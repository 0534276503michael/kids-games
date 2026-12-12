-- עולם המשחקים: משפחות חברות.
-- הורה יוצר "קוד חברות" (8 תווים, שבוע, פעם אחת) ונותן אותו להורה במשפחה אחרת. כשההורה השני מקליד אותו,
-- שתי המשפחות הופכות לחברות, וכל הילדים בשתיהן יכולים לבקר זה בעולם של זה דרך "שער החברים".
-- כל הורה יכול לבטל חברות בכל רגע. משפחה אחרת רואה רק מה שצריך לעולם: שם, צבע, דמות, הפריטים והסידור.

create table if not exists public.family_friends (
  a uuid not null references public.families on delete cascade,
  b uuid not null references public.families on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
alter table public.family_friends enable row level security;
revoke all on public.family_friends from anon, authenticated;

alter table public.family_secrets add column if not exists friend_code text unique;
alter table public.family_secrets add column if not exists friend_expires timestamptz;

create or replace function public.are_friends(f1 uuid, f2 uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select f1 is not null and f2 is not null and f1 <> f2 and exists (select 1 from public.family_friends where a = least(f1, f2) and b = greatest(f1, f2))
$$;

create or replace function public.create_friend_code()
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_parent() then raise exception 'רק הורה יכול לחבר משפחות'; end if;
  loop
    c := public._new_code(8);
    exit when not exists (select 1 from public.family_secrets where friend_code = c or invite_code = c);
  end loop;
  update public.family_secrets set friend_code = c, friend_expires = now() + interval '7 days' where family_id = public.my_family_id();
  return c;
end $$;

create or replace function public.add_friend_family(code text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_family_id(); other uuid; nm text; key text := 'friend:' || coalesce(auth.uid()::text, '');
begin
  if not public.is_parent() then raise exception 'רק הורה יכול לחבר משפחות'; end if;
  perform public._check_attempts(key);
  select family_id into other from public.family_secrets where friend_code = upper(trim(code)) and friend_expires > now();
  if other is null then perform public._fail_attempt(key); raise exception 'הקוד לא נכון או שפג תוקפו'; end if;
  if other = me then raise exception 'זה הקוד של המשפחה שלכם. תנו אותו להורה במשפחה השנייה'; end if;
  insert into public.family_friends (a, b) values (least(me, other), greatest(me, other)) on conflict do nothing;
  update public.family_secrets set friend_code = null, friend_expires = null where family_id = other;
  select name into nm from public.families where id = other;
  return nm;
end $$;

create or replace function public.remove_friend_family(fid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_family_id();
begin
  if not public.is_parent() then raise exception 'רק הורה יכול לבטל חברות'; end if;
  delete from public.family_friends where a = least(me, fid) and b = greatest(me, fid);
end $$;

-- כל מה שצריך כדי לבקר אצל משפחות חברות, בקריאה אחת (גם ממכשיר של ילד)
create or replace function public.friend_world()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select public.my_family_id() as f),
  fr as (select case when ff.a = me.f then ff.b else ff.a end as fid from public.family_friends ff, me where me.f in (ff.a, ff.b)),
  ks as (select k.* from public.kids k join fr on fr.fid = k.family_id)
  select jsonb_build_object(
    'families', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name) order by f.name) from public.families f join fr on fr.fid = f.id), '[]'),
    'kids', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'family_id', family_id, 'name', name, 'color', color, 'avatar', coalesce(avatar, '{}'::jsonb)) order by created_at) from ks), '[]'),
    'owned', coalesce((select jsonb_object_agg(kid_id, items) from (select ki.kid_id, jsonb_agg(ki.item_id) items from public.kid_items ki join ks on ks.id = ki.kid_id group by ki.kid_id) o), '{}'),
    'places', coalesce((select jsonb_object_agg(p.kid_id, p.layout) from public.kid_place p join ks on ks.id = p.kid_id), '{}'),
    'locked', coalesce((select jsonb_agg(g.kid_id) from public.kid_gate g join ks on ks.id = g.kid_id), '[]')
  )
$$;

-- שערים: גם ילדים ממשפחה חברה (אותו קוד כניסה, אותה הגבלת ניסיונות)
create or replace function public.open_gate(target uuid, code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare h text; tf uuid; key text := 'gate:' || coalesce(auth.uid()::text, '') || ':' || target;
begin
  select family_id into tf from public.kids where id = target;
  if tf is null or not (tf = public.my_family_id() or public.are_friends(tf, public.my_family_id())) then raise exception 'אין הרשאה'; end if;
  select code_hash into h from public.kid_gate where kid_id = target;
  if h is null then return true; end if;
  perform public._check_attempts(key);
  if h = extensions.crypt(coalesce(code, ''), h) then return true; end if;
  perform public._fail_attempt(key);
  return false;
end $$;

grant execute on function public.create_friend_code(), public.add_friend_family(text), public.remove_friend_family(uuid), public.friend_world(), public.open_gate(uuid, text) to authenticated;
revoke execute on function public.create_friend_code(), public.add_friend_family(text), public.remove_friend_family(uuid), public.friend_world(), public.are_friends(uuid, uuid), public.open_gate(uuid, text) from anon;
revoke execute on function public.are_friends(uuid, uuid) from authenticated;
