-- עולם המשחקים: המשימות של עיר העתיד (עולם 2). מנגנון אחד לכל 4 המשימות.
-- כל ילד: שורה לכל משימה (m = 1..4). כל שלב נשמר, את התשובות בודק השרת, הפרס פעם אחת לכל ילד.
-- משימה מתחילה רק אחרי שהקודמת הושלמה. הפרטים בכוונה לא מוסברים כאן.

-- פרס מיוחד בסוף המשימה הרביעית: רכב שלא נמכר בחנות (active = false: לא מוצג בחנות)
insert into public.shop_items (id, category, name, icon, style, price, sort, active) values
  ('skycar', 'car', 'מכונית מעופפת', '🛸', null, 99999, 99, false)
on conflict (id) do nothing;

create table if not exists public.kid_future (
  kid_id uuid not null references public.kids on delete cascade,
  m smallint not null check (m between 1 and 4),
  step int not null default 0,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (kid_id, m)
);
alter table public.kid_future enable row level security;
revoke all on public.kid_future from anon, authenticated;

-- כמה שלבים בכל משימה, ומה הפרס
create or replace function public.fut_max(m int) returns int language sql immutable as $$
  select case m when 1 then 6 when 2 then 9 when 3 then 9 when 4 then 9 else 0 end
$$;
create or replace function public.fut_prize(m int) returns int language sql immutable as $$
  select case m when 1 then 800 when 2 then 900 when 3 then 1000 when 4 then 1100 else 0 end
$$;

create or replace function public.fut_get(k uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  return jsonb_build_object('today', today, 'm', coalesce((select jsonb_object_agg(m::text, jsonb_build_object('step', step, 'done_at', done_at,
    'day', (updated_at at time zone 'Asia/Jerusalem')::date)) from public.kid_future where kid_id = k), '{}'::jsonb));
end $$;

create or replace function public.fut_step(k uuid, mi int, to_step int, answer text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int; last_day date; a text := lower(regexp_replace(coalesce(answer, ''), '[\s"''.,!?״׳-]', '', 'g')); ok boolean;
  today date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if mi < 1 or mi > 4 then return jsonb_build_object('ok', false, 'step', 0); end if;
  -- משימה נפתחת רק אחרי שהקודמת הושלמה
  if mi > 1 and not exists (select 1 from public.kid_future where kid_id = k and m = mi - 1 and done_at is not null) then
    return jsonb_build_object('ok', false, 'step', 0, 'locked', true); end if;
  perform pg_advisory_xact_lock(hashtext('fut:' || k || ':' || mi));
  select step, (updated_at at time zone 'Asia/Jerusalem')::date into cur, last_day from public.kid_future where kid_id = k and m = mi;
  cur := coalesce(cur, 0);
  if to_step <= cur then return jsonb_build_object('ok', true, 'step', cur); end if;
  if to_step <> cur + 1 or to_step > public.fut_max(mi) then return jsonb_build_object('ok', false, 'step', cur); end if;
  -- במשימה הרביעית: כמה שלבים אפשר לעשות רק ביום חדש
  if mi = 4 and to_step in (4, 5) and last_day >= today then return jsonb_build_object('ok', false, 'step', cur, 'wait', true); end if;
  ok := case
    when mi = 1 and to_step = 6 then a = '8631'
    when mi = 2 and to_step = 7 then a like '%קריסטל%'
    when mi = 3 and to_step = 3 then a = '20'
    when mi = 4 and to_step = 2 then a = '13'
    when mi = 4 and to_step = 8 then a like '%כוכבים%'
    else true end;
  if not ok then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_future (kid_id, m, step) values (k, mi, to_step)
    on conflict (kid_id, m) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;

create or replace function public.fut_claim(k uuid, mi int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid; prize int := public.fut_prize(mi); gift text := null;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('fut:' || k || ':' || mi));
  select * into q from public.kid_future where kid_id = k and m = mi;
  if q is null or q.step < public.fut_max(mi) then raise exception 'המשימה עוד לא הושלמה'; end if;
  if q.done_at is not null then return jsonb_build_object('paid', 0, 'done_at', q.done_at); end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_future set done_at = now(), updated_at = now() where kid_id = k and m = mi;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note)
    values (fid, k, prize, 'mission', 'עיר העתיד: משימה ' || mi);
  if mi = 4 and not exists (select 1 from public.kid_items where kid_id = k and item_id = 'skycar') then
    insert into public.kid_items (kid_id, item_id, family_id) values (k, 'skycar', fid);
    gift := 'skycar';
  end if;
  return jsonb_build_object('paid', prize, 'gift', gift, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.fut_get(uuid), public.fut_step(uuid, int, int, text), public.fut_claim(uuid, int) to authenticated;
revoke execute on function public.fut_get(uuid), public.fut_step(uuid, int, int, text), public.fut_claim(uuid, int) from anon;
