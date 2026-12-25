-- עולם המשחקים: המשימות של המערב הפרוע (עולם 3). מנגנון אחד לכל המשימות של המערב.
-- כל ילד: שורה לכל משימה (m). השרת זוכר מתי התחיל הניסיון האחרון, ונותן את הפרס פעם אחת בלבד.
-- משימה 1 (משרד הרישום): אפשר לקבל את הפרס רק אחרי שעברו לפחות כמעט 7 דקות מתחילת הניסיון.
-- אפשר להריץ שוב בלי בעיה.

create table if not exists public.kid_west (
  kid_id uuid not null references public.kids on delete cascade,
  m smallint not null check (m between 1 and 9),
  started_at timestamptz,
  tries int not null default 0,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (kid_id, m)
);
alter table public.kid_west enable row level security;
revoke all on public.kid_west from anon, authenticated;

create or replace function public.west_prize(m int) returns int language sql immutable as $$
  select case m when 1 then 500 else 0 end
$$;
-- כמה זמן (בשניות) חייב לעבור מתחילת הניסיון עד שאפשר לסיים (קצת פחות מ-7 דקות, בגלל הבדלי שעון)
create or replace function public.west_min_secs(m int) returns int language sql immutable as $$
  select case m when 1 then 400 else 0 end
$$;

create or replace function public.west_get(k uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  return jsonb_build_object('m', coalesce((select jsonb_object_agg(m::text, jsonb_build_object('started_at', started_at, 'done_at', done_at, 'tries', tries))
    from public.kid_west where kid_id = k), '{}'::jsonb));
end $$;

-- ניסיון חדש מתחיל (גם אחרי שנתפסים): השעון מתאפס
create or replace function public.west_start(k uuid, mi int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if mi < 1 or mi > 1 then return jsonb_build_object('ok', false); end if;
  perform pg_advisory_xact_lock(hashtext('west:' || k || ':' || mi));
  select * into q from public.kid_west where kid_id = k and m = mi;
  if q.done_at is not null then return jsonb_build_object('ok', true, 'done_at', q.done_at); end if;
  insert into public.kid_west (kid_id, m, started_at, tries) values (k, mi, now(), 1)
    on conflict (kid_id, m) do update set started_at = now(), tries = public.kid_west.tries + 1, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.west_claim(k uuid, mi int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid; prize int := public.west_prize(mi);
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('west:' || k || ':' || mi));
  select * into q from public.kid_west where kid_id = k and m = mi;
  if q is null or q.started_at is null then raise exception 'המשימה עוד לא התחילה'; end if;
  if q.done_at is not null then return jsonb_build_object('paid', 0, 'done_at', q.done_at); end if;
  if now() - q.started_at < make_interval(secs => public.west_min_secs(mi)) then raise exception 'משרד הרישום עוד סגור'; end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_west set done_at = now(), updated_at = now() where kid_id = k and m = mi;
  if prize > 0 then
    insert into public.coin_ledger (family_id, kid_id, amount, reason, note)
      values (fid, k, prize, 'mission', 'המערב הפרוע: משימה ' || mi);
  end if;
  return jsonb_build_object('paid', prize, 'done_at', now(), 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.west_get(uuid), public.west_start(uuid, int), public.west_claim(uuid, int) to authenticated;
revoke execute on function public.west_get(uuid), public.west_start(uuid, int), public.west_claim(uuid, int) from anon;
