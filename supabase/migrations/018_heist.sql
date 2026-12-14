-- עולם המשחקים: משימה שלישית בעיר. התקדמות לכל ילד, 600 מטבעות פעם אחת
create table if not exists public.kid_heist (
  kid_id uuid primary key references public.kids on delete cascade,
  step int not null default 0,
  done_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.kid_heist enable row level security;
revoke all on public.kid_heist from anon, authenticated;

create or replace function public.heist_get(k uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  return coalesce((select jsonb_build_object('step', step, 'done_at', done_at) from public.kid_heist where kid_id = k), jsonb_build_object('step', 0));
end $$;

create or replace function public.heist_step(k uuid, to_step int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select step into cur from public.kid_heist where kid_id = k;
  cur := coalesce(cur, 0);
  if to_step <= cur then return jsonb_build_object('ok', true, 'step', cur); end if;
  if to_step <> cur + 1 or to_step > 5 then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_heist (kid_id, step) values (k, to_step)
    on conflict (kid_id) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;

create or replace function public.heist_claim(k uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('heist:' || k));
  select * into q from public.kid_heist where kid_id = k;
  if q is null or q.step < 5 then raise exception 'המשימה עוד לא הושלמה'; end if;
  if q.done_at is not null then return jsonb_build_object('paid', 0, 'done_at', q.done_at); end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_heist set done_at = now(), updated_at = now() where kid_id = k;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, 600, 'mission', 'הכתר של העירייה');
  return jsonb_build_object('paid', 600, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.heist_get(uuid), public.heist_step(uuid, int), public.heist_claim(uuid) to authenticated;
revoke execute on function public.heist_get(uuid), public.heist_step(uuid, int), public.heist_claim(uuid) from anon;
