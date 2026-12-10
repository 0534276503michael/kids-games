-- עולם המשחקים: אזור מפתח
--   app_admins     מי מפתח של האפליקציה (רק הם רואים את אזור המפתח)
--   app_settings   הגדרות לכל האפליקציה: משחקים כבויים, הודעה לכל המשתמשים. כולם קוראים, רק מפתח כותב
--   shop_items     נוספה עמודה active: פריט כבוי לא מוצג בחנות ואי אפשר לקנות אותו
-- את המפתח הראשון מוסיפים ידנית ב-SQL Editor (לא בקובץ הזה, כדי שכתובת המייל לא תהיה בקוד הציבורי):
--   insert into public.app_admins (user_id) select id from auth.users where email = '...';

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

create or replace function public.is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid())
$$;

create table if not exists public.app_settings (
  key text primary key check (key in ('games', 'announcement')),
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values ('games', '{"disabled": []}'), ('announcement', '{}') on conflict do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "settings: everyone reads" on public.app_settings;
create policy "settings: everyone reads" on public.app_settings for select to anon, authenticated using (true);
revoke insert, update, delete on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;

create or replace function public.set_app_setting(k text, v jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'רק מפתח'; end if;
  insert into public.app_settings (key, value, updated_at) values (k, coalesce(v, '{}'::jsonb), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

-- ===================== חנות =====================
alter table public.shop_items add column if not exists active boolean not null default true;

create or replace function public.admin_upsert_item(item_id text, cat text, item_name text, item_icon text, item_style text, item_price int, item_sort int, is_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'רק מפתח'; end if;
  if item_id !~ '^[a-z][a-z0-9-]{1,30}$' then raise exception 'מזהה: אותיות באנגלית קטנות, מספרים ומקף'; end if;
  if char_length(coalesce(item_name, '')) not between 1 and 30 then raise exception 'שם הפריט: 1 עד 30 תווים'; end if;
  if char_length(coalesce(item_icon, '')) not between 1 and 8 then raise exception 'אייקון: אימוג''י אחד'; end if;
  if item_price is null or item_price not between 0 and 100000 then raise exception 'מחיר לא תקין'; end if;
  insert into public.shop_items (id, category, name, icon, style, price, sort, active)
  values (item_id, cat, item_name, item_icon, nullif(item_style, ''), item_price, coalesce(item_sort, 0), coalesce(is_active, true))
  on conflict (id) do update set category = excluded.category, name = excluded.name, icon = excluded.icon,
    style = excluded.style, price = excluded.price, sort = excluded.sort, active = excluded.active;
end $$;

-- קנייה רק של פריט פעיל
create or replace function public.buy_item(k uuid, item text)
returns int language plpgsql security definer set search_path = public as $$
declare fid uuid; p int; nm text; bal int;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select family_id into fid from public.kids where id = k;
  select price, name into p, nm from public.shop_items where id = item and active;
  if p is null then raise exception 'הפריט לא קיים בחנות'; end if;
  perform pg_advisory_xact_lock(hashtext(k::text));
  if exists (select 1 from public.kid_items where kid_id = k and item_id = item) then raise exception 'הפריט כבר שלך'; end if;
  select coalesce(sum(amount), 0) into bal from public.coin_ledger where kid_id = k;
  if bal < p then raise exception 'אין מספיק מטבעות (יש %, צריך %)', bal, p; end if;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, -p, 'purchase', nm);
  insert into public.kid_items (kid_id, item_id, family_id) values (k, item, fid);
  return bal - p;
end $$;

-- ===================== סטטיסטיקות ומשפחות =====================
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_app_admin() then raise exception 'רק מפתח'; end if;
  select jsonb_build_object(
    'families', (select count(*) from public.families),
    'parents', (select count(*) from public.family_members where role = 'parent'),
    'kids', (select count(*) from public.kids),
    'kid_devices', (select count(*) from public.family_members where role = 'kid'),
    'plays_today', (select count(*) from public.results where mode <> 'adjust' and mode <> 'bonus' and mode <> 'build'
                      and created_at >= date_trunc('day', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem'),
    'plays_7d', (select count(*) from public.results where mode not in ('adjust', 'bonus', 'build') and created_at > now() - interval '7 days'),
    'active_families_7d', (select count(distinct family_id) from public.results where created_at > now() - interval '7 days'),
    'coins_earned', (select coalesce(sum(amount), 0) from public.coin_ledger where amount > 0),
    'coins_spent', (select coalesce(-sum(amount), 0) from public.coin_ledger where reason = 'purchase'),
    'purchases', (select count(*) from public.kid_items),
    'by_game_7d', coalesce((select jsonb_object_agg(game, n) from (
        select game, count(*) n from public.results where mode not in ('adjust', 'bonus', 'build') and created_at > now() - interval '7 days' group by game) g), '{}'::jsonb),
    'top_items', coalesce((select jsonb_agg(jsonb_build_object('id', item_id, 'n', n) order by n desc) from (
        select item_id, count(*) n from public.kid_items group by item_id order by n desc limit 5) t), '[]'::jsonb)
  ) into r;
  return r;
end $$;

create or replace function public.admin_families()
returns table (id uuid, name text, code text, created_at timestamptz, parents int, kids int, kid_devices int, points int, plays int, last_play timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'רק מפתח'; end if;
  return query
  select f.id, f.name, f.code, f.created_at,
    (select count(*)::int from public.family_members m where m.family_id = f.id and m.role = 'parent'),
    (select count(*)::int from public.kids k where k.family_id = f.id),
    (select count(*)::int from public.family_members m where m.family_id = f.id and m.role = 'kid'),
    (select coalesce(sum(r.points), 0)::int from public.results r where r.family_id = f.id),
    (select count(*)::int from public.results r where r.family_id = f.id and r.mode not in ('adjust', 'bonus', 'build')),
    (select max(r.created_at) from public.results r where r.family_id = f.id)
  from public.families f
  order by 10 desc nulls last, f.created_at desc;
end $$;

grant execute on function public.is_app_admin(), public.set_app_setting(text, jsonb),
  public.admin_upsert_item(text, text, text, text, text, int, int, boolean), public.admin_stats(), public.admin_families()
  to authenticated;
