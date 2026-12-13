-- עולם המשחקים: משימה שנייה בעיר. התקדמות לכל ילד, תשובות נבדקות בשרת, 500 מטבעות פעם אחת.

alter table public.coin_ledger drop constraint if exists coin_ledger_reason_check;
alter table public.coin_ledger add constraint coin_ledger_reason_check check (reason in ('game', 'purchase', 'parent', 'daily', 'task', 'job', 'treasure', 'mission'));

create table if not exists public.kid_mission (
  kid_id uuid primary key references public.kids on delete cascade,
  step int not null default 0,
  done_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.kid_mission enable row level security;
revoke all on public.kid_mission from anon, authenticated;

create or replace function public.mission_get(k uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  return coalesce((select jsonb_build_object('step', step, 'done_at', done_at) from public.kid_mission where kid_id = k), jsonb_build_object('step', 0));
end $$;

create or replace function public.mission_step(k uuid, to_step int, answer text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int; a text := lower(regexp_replace(coalesce(answer, ''), '[\s"''.!?״׳-]', '', 'g')); ok boolean;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select step into cur from public.kid_mission where kid_id = k;
  cur := coalesce(cur, 0);
  if to_step <= cur then return jsonb_build_object('ok', true, 'step', cur); end if;
  if to_step <> cur + 1 then return jsonb_build_object('ok', false, 'step', cur); end if;
  ok := case to_step
    when 2 then a = '25'
    when 7 then a = '7391'
    when 9 then a in ('חללית', 'החללית')
    else true end;
  if not ok then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_mission (kid_id, step) values (k, to_step)
    on conflict (kid_id) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;

create or replace function public.mission_claim(k uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('mission:' || k));
  select * into q from public.kid_mission where kid_id = k;
  if q is null or q.step < 9 then raise exception 'המשימה עוד לא הושלמה'; end if;
  if q.done_at is not null then return jsonb_build_object('paid', 0, 'done_at', q.done_at); end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_mission set done_at = now(), updated_at = now() where kid_id = k;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, 500, 'mission', 'המשימה של בִּיפּ');
  return jsonb_build_object('paid', 500, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.mission_get(uuid), public.mission_step(uuid, int, text), public.mission_claim(uuid) to authenticated;
revoke execute on function public.mission_get(uuid), public.mission_step(uuid, int, text), public.mission_claim(uuid) from anon;
