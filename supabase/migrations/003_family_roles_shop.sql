-- עולם המשחקים: משפחות עם כמה הורים, אזור אישי לילדים, קוד הורים, עריכת נקודות ומטבעות, וחנות.
--
-- המודל:
--   families        משפחה. הנתונים של המשפחה שייכים לה, לא למשתמש אחד.
--   family_members  מי שייך למשפחה ובאיזה תפקיד: הורה (חשבון Google) או ילד (מכשיר של ילד).
--   family_secrets  קוד הורים וקוד הזמנה, מוצפנים. אף אחד לא קורא אותם ישירות, רק דרך פונקציות.
--   kid_secrets     הסיסמה של כל ילד, מוצפנת.
--   shop_items      הפריטים בחנות.   kid_items  מה כל ילד קנה.
-- כל פעולה רגישה (קנייה, עריכת מטבעות, בדיקת סיסמה) עוברת דרך פונקציה בשרת שבודקת הרשאה.
--
-- המשפחה הקיימת מקבלת את אותו מזהה כמו המשתמש שפתח אותה, כך שכל הנתונים הקיימים נשמרים כמו שהם.

create extension if not exists pgcrypto with schema extensions;

-- ===================== טבלאות =====================
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'המשפחה שלנו' check (char_length(name) between 1 and 40),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  user_id uuid primary key references auth.users on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  role text not null check (role in ('parent', 'kid')),
  kid_id uuid references public.kids on delete cascade,
  created_at timestamptz not null default now(),
  check ((role = 'kid') = (kid_id is not null))
);
create index if not exists family_members_family_idx on public.family_members (family_id);
create index if not exists family_members_kid_idx on public.family_members (kid_id);

create table if not exists public.family_secrets (
  family_id uuid primary key references public.families on delete cascade,
  parent_pin_hash text,
  invite_code text unique,
  invite_expires timestamptz
);

create table if not exists public.kid_secrets (
  kid_id uuid primary key references public.kids on delete cascade,
  pass_hash text not null
);

create table if not exists public.auth_attempts (
  id bigint generated always as identity primary key,
  key text not null,
  at timestamptz not null default now()
);
create index if not exists auth_attempts_key_idx on public.auth_attempts (key, at);

create table if not exists public.shop_items (
  id text primary key,
  category text not null check (category in ('hat', 'pet', 'bg')),
  name text not null,
  icon text not null,
  style text,
  price int not null check (price >= 0),
  sort int not null default 0
);

create table if not exists public.kid_items (
  kid_id uuid not null references public.kids on delete cascade,
  item_id text not null references public.shop_items,
  family_id uuid not null,
  bought_at timestamptz not null default now(),
  primary key (kid_id, item_id)
);

alter table public.kids add column if not exists avatar jsonb not null default '{}'::jsonb;
alter table public.kids add column if not exists has_password boolean not null default false;
alter table public.coin_ledger add column if not exists note text;
alter table public.results add column if not exists note text;

create or replace function public._new_code(len int) returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  s text := '';
begin
  for i in 1..len loop
    s := s || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return s;
end $$;

-- ===================== העברת המשפחות הקיימות =====================
insert into public.families (id, name, code)
select u.id,
       coalesce(nullif(split_part(u.raw_user_meta_data->>'full_name', ' ', 1), ''), 'המשפחה שלנו'),
       public._new_code(6)
from auth.users u
where coalesce(u.is_anonymous, false) = false
  and not exists (select 1 from public.families f where f.id = u.id)
on conflict do nothing;

insert into public.family_members (user_id, family_id, role)
select f.id, f.id, 'parent' from public.families f
where exists (select 1 from auth.users u where u.id = f.id)
on conflict do nothing;
insert into public.family_secrets (family_id) select id from public.families on conflict do nothing;

-- המשפחה של כל ילד/תוצאה/מטבע מצביעה עכשיו על families
alter table public.kids drop constraint if exists kids_family_id_fkey;
alter table public.kids add constraint kids_family_id_fkey foreign key (family_id) references public.families on delete cascade;
alter table public.results drop constraint if exists results_family_id_fkey;
alter table public.results add constraint results_family_id_fkey foreign key (family_id) references public.families on delete cascade;
alter table public.coin_ledger drop constraint if exists coin_ledger_family_id_fkey;
alter table public.coin_ledger add constraint coin_ledger_family_id_fkey foreign key (family_id) references public.families on delete cascade;

-- נקודות: הורה יכול גם להוריד נקודות (מצב adjust)
alter table public.results drop constraint if exists results_points_check;
alter table public.results add constraint results_points_check check (
  (mode = 'adjust' and points between -100000 and 100000) or (mode <> 'adjust' and points between 0 and 5000));
alter table public.results drop constraint if exists results_mode_check;
alter table public.results add constraint results_mode_check check (mode in ('build', 'solve', 'ready', 'bonus', 'play', 'adjust'));

-- ===================== פונקציות עזר =====================
create or replace function public.my_family_id() returns uuid
language sql stable security definer set search_path = public as $$
  select family_id from public.family_members where user_id = auth.uid()
$$;
create or replace function public.is_parent() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_members where user_id = auth.uid() and role = 'parent')
$$;
create or replace function public.my_kid_id() returns uuid
language sql stable security definer set search_path = public as $$
  select kid_id from public.family_members where user_id = auth.uid() and role = 'kid'
$$;
-- האם המשתמש הנוכחי רשאי לפעול בשם הילד: הורה במשפחה של הילד, או הילד עצמו
create or replace function public.can_act_for(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and family_id = public.my_family_id())
     and (public.is_parent() or public.my_kid_id() = k)
$$;

-- הגבלת ניסיונות: עד 8 טעויות ב-15 דקות לכל מפתח
create or replace function public._check_attempts(k text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.auth_attempts where at < now() - interval '1 day';
  if (select count(*) from public.auth_attempts where key = k and at > now() - interval '15 minutes') >= 8 then
    raise exception 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה' using errcode = 'P0001';
  end if;
end $$;
create or replace function public._fail_attempt(k text) returns void
language sql security definer set search_path = public as $$
  insert into public.auth_attempts (key) values (k)
$$;



-- ===================== ברירות מחדל =====================
alter table public.kids alter column family_id set default public.my_family_id();
alter table public.results alter column family_id set default public.my_family_id();

-- ===================== הרשאות (RLS) =====================
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_secrets enable row level security;
alter table public.kid_secrets enable row level security;
alter table public.auth_attempts enable row level security;
alter table public.shop_items enable row level security;
alter table public.kid_items enable row level security;

drop policy if exists "families: members read" on public.families;
create policy "families: members read" on public.families for select to authenticated using (id = public.my_family_id());
drop policy if exists "families: parents rename" on public.families;
create policy "families: parents rename" on public.families for update to authenticated
  using (id = public.my_family_id() and public.is_parent()) with check (id = public.my_family_id());

drop policy if exists "members: read own family" on public.family_members;
create policy "members: read own family" on public.family_members for select to authenticated using (family_id = public.my_family_id());

-- ילדים: כל המשפחה רואה, רק הורים מוסיפים, עורכים ומוחקים
drop policy if exists "kids: own family" on public.kids;
drop policy if exists "kids: family reads" on public.kids;
create policy "kids: family reads" on public.kids for select to authenticated using (family_id = public.my_family_id());
drop policy if exists "kids: parents insert" on public.kids;
create policy "kids: parents insert" on public.kids for insert to authenticated with check (family_id = public.my_family_id() and public.is_parent());
drop policy if exists "kids: parents update" on public.kids;
create policy "kids: parents update" on public.kids for update to authenticated
  using (family_id = public.my_family_id() and public.is_parent()) with check (family_id = public.my_family_id());
drop policy if exists "kids: parents delete" on public.kids;
create policy "kids: parents delete" on public.kids for delete to authenticated using (family_id = public.my_family_id() and public.is_parent());

-- תוצאות: הורה רושם לכל ילד במשפחה, ילד רק לעצמו. עריכות (adjust) רק דרך פונקציה
drop policy if exists "results: read own" on public.results;
create policy "results: read own" on public.results for select to authenticated using (family_id = public.my_family_id());
drop policy if exists "results: insert own" on public.results;
create policy "results: insert own" on public.results for insert to authenticated with check (
  family_id = public.my_family_id() and mode <> 'adjust' and public.can_act_for(kid_id));
drop policy if exists "results: delete own" on public.results;
create policy "results: delete own" on public.results for delete to authenticated using (family_id = public.my_family_id() and public.is_parent());

drop policy if exists "coins: read own" on public.coin_ledger;
create policy "coins: read own" on public.coin_ledger for select to authenticated using (family_id = public.my_family_id());

drop policy if exists "shop: everyone reads" on public.shop_items;
create policy "shop: everyone reads" on public.shop_items for select to authenticated using (true);
drop policy if exists "kid items: family reads" on public.kid_items;
create policy "kid items: family reads" on public.kid_items for select to authenticated using (family_id = public.my_family_id());

revoke all on public.family_secrets, public.kid_secrets, public.auth_attempts from anon, authenticated;
revoke insert, update, delete on public.family_members, public.kid_items, public.shop_items, public.coin_ledger from anon, authenticated;
grant select on public.families, public.family_members, public.shop_items, public.kid_items to authenticated;
revoke update on public.families from authenticated;
grant update (name) on public.families to authenticated;
revoke update on public.kids from authenticated;
grant update (name, color) on public.kids to authenticated;

-- מטבעות: לא על עריכות של הורים
create or replace function public.grant_coins_for_result()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  daily_cap constant int := 100;
  earned int;
  today int;
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem';
begin
  if new.points <= 0 or new.mode = 'adjust' then return new; end if;
  earned := greatest(1, round(new.points / 10.0)::int);
  select coalesce(sum(amount), 0) into today from public.coin_ledger
   where kid_id = new.kid_id and reason = 'game' and game = new.game and created_at >= day_start;
  earned := least(earned, greatest(0, daily_cap - today));
  if earned > 0 then
    insert into public.coin_ledger (family_id, kid_id, amount, reason, game, result_id)
    values (new.family_id, new.kid_id, earned, 'game', new.game, new.id);
  end if;
  return new;
end $$;
revoke execute on function public.grant_coins_for_result() from public, anon, authenticated;

-- ===================== פונקציות למשפחה =====================
-- מי אני: משפחה, תפקיד, ילד (אם אני ילד), והאם יש קוד הורים
create or replace function public.my_membership()
returns table (family_id uuid, family_name text, family_code text, role text, kid_id uuid, has_parent_pin boolean)
language sql stable security definer set search_path = public as $$
  select f.id, f.name, case when m.role = 'parent' then f.code end, m.role, m.kid_id,
         (s.parent_pin_hash is not null)
  from public.family_members m
  join public.families f on f.id = m.family_id
  left join public.family_secrets s on s.family_id = f.id
  where m.user_id = auth.uid()
$$;

create or replace function public.create_family(fname text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid; c text;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'רק הורה שמחובר עם Google יכול לפתוח משפחה';
  end if;
  select family_id into fid from public.family_members where user_id = auth.uid();
  if fid is not null then return fid; end if;
  loop
    c := public._new_code(6);
    exit when not exists (select 1 from public.families where code = c);
  end loop;
  insert into public.families (name, code) values (coalesce(nullif(trim(fname), ''), 'המשפחה שלנו'), c) returning id into fid;
  insert into public.family_secrets (family_id) values (fid);
  insert into public.family_members (user_id, family_id, role) values (auth.uid(), fid, 'parent');
  return fid;
end $$;

-- הזמנת הורה שני: קוד חד-פעמי לשבוע
create or replace function public.create_parent_invite()
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_parent() then raise exception 'רק הורה יכול להזמין'; end if;
  loop
    c := public._new_code(8);
    exit when not exists (select 1 from public.family_secrets where invite_code = c);
  end loop;
  update public.family_secrets set invite_code = c, invite_expires = now() + interval '7 days' where family_id = public.my_family_id();
  return c;
end $$;

create or replace function public.join_family(invite text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'צריך להתחבר עם Google כדי להצטרף כהורה';
  end if;
  if exists (select 1 from public.family_members where user_id = auth.uid()) then
    raise exception 'החשבון הזה כבר שייך למשפחה';
  end if;
  perform public._check_attempts('invite:' || auth.uid());
  select family_id into fid from public.family_secrets
   where invite_code = upper(trim(invite)) and invite_expires > now();
  if fid is null then
    perform public._fail_attempt('invite:' || auth.uid());
    raise exception 'קוד ההזמנה לא נכון או שפג תוקפו';
  end if;
  insert into public.family_members (user_id, family_id, role) values (auth.uid(), fid, 'parent');
  update public.family_secrets set invite_code = null, invite_expires = null where family_id = fid;
  return fid;
end $$;

-- ===================== קוד הורים =====================
create or replace function public.verify_parent_pin(pin text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare h text; k text := 'pin:' || public.my_family_id();
begin
  if not public.is_parent() then return false; end if;
  perform public._check_attempts(k);
  select parent_pin_hash into h from public.family_secrets where family_id = public.my_family_id();
  if h is not null and h = extensions.crypt(pin, h) then return true; end if;
  perform public._fail_attempt(k);
  return false;
end $$;

-- קביעת קוד הורים: צריך את הקוד הישן, או התחברות טרייה עם Google (ב-10 הדקות האחרונות) למי ששכח
create or replace function public.set_parent_pin(new_pin text, old_pin text default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare h text; fresh boolean;
begin
  if not public.is_parent() then raise exception 'רק הורה יכול לקבוע קוד הורים'; end if;
  if new_pin !~ '^[0-9]{4,8}$' then raise exception 'קוד הורים הוא 4 עד 8 ספרות'; end if;
  select parent_pin_hash into h from public.family_secrets where family_id = public.my_family_id();
  select coalesce(bool_or((a->>'timestamp')::bigint > extract(epoch from now()) - 600), false) into fresh
    from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a;
  if h is not null and not fresh and (old_pin is null or h <> extensions.crypt(old_pin, h)) then
    raise exception 'הקוד הנוכחי לא נכון. שכחתם? התנתקו והתחברו שוב עם Google, ואז אפשר לקבוע קוד חדש';
  end if;
  update public.family_secrets set parent_pin_hash = extensions.crypt(new_pin, extensions.gen_salt('bf'))
   where family_id = public.my_family_id();
end $$;

-- ===================== סיסמאות ילדים =====================
create or replace function public.set_kid_password(k uuid, pass text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not (public.is_parent() and exists (select 1 from public.kids where id = k and family_id = public.my_family_id())) then
    raise exception 'רק הורה יכול לקבוע סיסמה';
  end if;
  if pass is null or pass = '' then
    delete from public.kid_secrets where kid_id = k;
    update public.kids set has_password = false where id = k;
  else
    if char_length(pass) not between 4 and 20 then raise exception 'סיסמה היא 4 עד 20 תווים'; end if;
    insert into public.kid_secrets (kid_id, pass_hash) values (k, extensions.crypt(pass, extensions.gen_salt('bf')))
      on conflict (kid_id) do update set pass_hash = excluded.pass_hash;
    update public.kids set has_password = true where id = k;
  end if;
  -- שינוי סיסמה מנתק את הילד מכל המכשירים שלו
  delete from public.family_members where kid_id = k;
end $$;

create or replace function public._kid_pass_ok(k uuid, pass text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select pass_hash into h from public.kid_secrets where kid_id = k;
  if h is null then return true; end if;  -- ילד בלי סיסמה
  return h = extensions.crypt(coalesce(pass, ''), h);
end $$;

-- כניסת ילד במכשיר המשפחתי (ההורה מחובר)
create or replace function public.check_kid_password(k uuid, pass text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.kids where id = k and family_id = public.my_family_id()) then return false; end if;
  perform public._check_attempts('kid:' || k);
  if public._kid_pass_ok(k, pass) then return true; end if;
  perform public._fail_attempt('kid:' || k);
  return false;
end $$;

-- כניסת ילד ממכשיר משלו: קודם רואים את הילדים במשפחה לפי קוד המשפחה
create or replace function public.family_kids_by_code(fcode text)
returns table (id uuid, name text, color text, avatar jsonb, has_password boolean)
language sql stable security definer set search_path = public as $$
  select k.id, k.name, k.color, k.avatar, k.has_password
  from public.kids k join public.families f on f.id = k.family_id
  where f.code = upper(trim(fcode))
  order by k.created_at
$$;

-- ואז המכשיר (משתמש אנונימי) מתחבר כילד אחרי בדיקת הסיסמה
create or replace function public.kid_claim(fcode text, k uuid, pass text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null or not coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'כניסת ילד היא ממכשיר שלא מחובר כהורה';
  end if;
  perform public._check_attempts('kid:' || k);
  select f.id into fid from public.families f join public.kids kk on kk.family_id = f.id
   where f.code = upper(trim(fcode)) and kk.id = k;
  if fid is null or not public._kid_pass_ok(k, pass) then
    perform public._fail_attempt('kid:' || k);
    raise exception 'הסיסמה לא נכונה';
  end if;
  insert into public.family_members (user_id, family_id, role, kid_id) values (auth.uid(), fid, 'kid', k)
    on conflict (user_id) do update set family_id = excluded.family_id, role = 'kid', kid_id = excluded.kid_id;
  return k;
end $$;

create or replace function public.leave_family_as_kid()
returns void language sql security definer set search_path = public as $$
  delete from public.family_members where user_id = auth.uid() and role = 'kid'
$$;

-- ===================== עריכה של הורים =====================
create or replace function public.parent_adjust(k uuid, points_delta int, coins_delta int, why text default null)
returns void language plpgsql security definer set search_path = public as $$
declare fid uuid := public.my_family_id(); cur_points int; cur_coins int;
begin
  if not (public.is_parent() and exists (select 1 from public.kids where id = k and family_id = fid)) then
    raise exception 'רק הורה יכול לערוך נקודות ומטבעות';
  end if;
  perform pg_advisory_xact_lock(hashtext(k::text));
  if coalesce(points_delta, 0) <> 0 then
    select coalesce(sum(points), 0) into cur_points from public.results where kid_id = k;
    if cur_points + points_delta < 0 then raise exception 'אי אפשר לרדת מתחת ל-0 נקודות (יש % נקודות)', cur_points; end if;
    insert into public.results (family_id, kid_id, game, mode, points, note)
    values (fid, k, 'parent', 'adjust', points_delta, left(why, 100));
  end if;
  if coalesce(coins_delta, 0) <> 0 then
    select coalesce(sum(amount), 0) into cur_coins from public.coin_ledger where kid_id = k;
    if cur_coins + coins_delta < 0 then raise exception 'אי אפשר לרדת מתחת ל-0 מטבעות (יש % מטבעות)', cur_coins; end if;
    insert into public.coin_ledger (family_id, kid_id, amount, reason, note)
    values (fid, k, coins_delta, 'parent', left(why, 100));
  end if;
end $$;

-- ===================== חנות =====================
create or replace function public.buy_item(k uuid, item text)
returns int language plpgsql security definer set search_path = public as $$
declare fid uuid; p int; nm text; bal int;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select family_id into fid from public.kids where id = k;
  select price, name into p, nm from public.shop_items where id = item;
  if p is null then raise exception 'הפריט לא קיים'; end if;
  perform pg_advisory_xact_lock(hashtext(k::text));
  if exists (select 1 from public.kid_items where kid_id = k and item_id = item) then raise exception 'הפריט כבר שלך'; end if;
  select coalesce(sum(amount), 0) into bal from public.coin_ledger where kid_id = k;
  if bal < p then raise exception 'אין מספיק מטבעות (יש %, צריך %)', bal, p; end if;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, -p, 'purchase', nm);
  insert into public.kid_items (kid_id, item_id, family_id) values (k, item, fid);
  return bal - p;
end $$;

create or replace function public.equip_item(k uuid, cat text, item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare av jsonb;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if cat not in ('hat', 'pet', 'bg') then raise exception 'קטגוריה לא מוכרת'; end if;
  if item is not null and not exists (
    select 1 from public.kid_items ki join public.shop_items s on s.id = ki.item_id
     where ki.kid_id = k and ki.item_id = item and s.category = cat) then
    raise exception 'הפריט לא שלך';
  end if;
  update public.kids set avatar = case when item is null then avatar - cat else jsonb_set(avatar, array[cat], to_jsonb(item)) end
   where id = k returning avatar into av;
  return av;
end $$;

-- פריטים בחנות
insert into public.shop_items (id, category, name, icon, style, price, sort) values
  ('cap',     'hat', 'כובע מצחייה',   '🧢', null, 20, 1),
  ('tophat',  'hat', 'כובע צילינדר',  '🎩', null, 40, 2),
  ('grad',    'hat', 'כובע סיום',     '🎓', null, 70, 3),
  ('crown',   'hat', 'כתר',           '👑', null, 150, 4),
  ('cat',     'pet', 'חתול',          '🐱', null, 50, 1),
  ('dog',     'pet', 'כלב',           '🐶', null, 50, 2),
  ('unicorn', 'pet', 'חד-קרן',        '🦄', null, 150, 3),
  ('dragon',  'pet', 'דרקון',         '🐉', null, 250, 4),
  ('sea',     'bg',  'ים',            '🌊', 'linear-gradient(160deg,#4fc3f7,#0277bd)', 60, 1),
  ('forest',  'bg',  'יער',           '🌲', 'linear-gradient(160deg,#81c784,#1b5e20)', 60, 2),
  ('sunset',  'bg',  'שקיעה',         '🌅', 'linear-gradient(160deg,#ffb74d,#d84315)', 90, 3),
  ('space',   'bg',  'חלל',           '🌌', 'linear-gradient(160deg,#311b92,#000000)', 120, 4)
on conflict (id) do update set category = excluded.category, name = excluded.name, icon = excluded.icon,
  style = excluded.style, price = excluded.price, sort = excluded.sort;

-- ===================== הרשאות לפונקציות =====================
revoke execute on function public._check_attempts(text), public._fail_attempt(text), public._new_code(int), public._kid_pass_ok(uuid, text) from public, anon, authenticated;
grant execute on function public.my_family_id(), public.is_parent(), public.my_kid_id(), public.can_act_for(uuid),
  public.my_membership(), public.create_family(text), public.create_parent_invite(), public.join_family(text),
  public.verify_parent_pin(text), public.set_parent_pin(text, text), public.set_kid_password(uuid, text),
  public.check_kid_password(uuid, text), public.kid_claim(text, uuid, text), public.leave_family_as_kid(),
  public.parent_adjust(uuid, int, int, text), public.buy_item(uuid, text), public.equip_item(uuid, text, text)
  to authenticated;
grant execute on function public.family_kids_by_code(text) to anon, authenticated;
