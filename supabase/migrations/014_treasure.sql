-- עולם המשחקים: משימת אי המטמון.
-- שלבים: 1 דיברו עם הקפטן בנמל, 2 פתרו את חידת הבניין (43), 3 מצאו את המפה, 4 מצאו את המפתחות,
-- 5 הגיעו לאי, 6-9 ארבע החידות באי, ואז חופרים: 1000 מטבעות פעם אחת לכל ילד. בפעם הבאה התיבה ריקה.
-- את התשובות בודק השרת, כך שאי אפשר לדלג על חידה.

alter table public.coin_ledger drop constraint if exists coin_ledger_reason_check;
alter table public.coin_ledger add constraint coin_ledger_reason_check check (reason in ('game', 'purchase', 'parent', 'daily', 'task', 'job', 'treasure'));

create table if not exists public.kid_quest (
  kid_id uuid primary key references public.kids on delete cascade,
  step int not null default 0,
  treasure_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.kid_quest enable row level security;
revoke all on public.kid_quest from anon, authenticated;

create or replace function public.quest_get(k uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  return coalesce((select jsonb_build_object('step', step, 'treasure_at', treasure_at) from public.kid_quest where kid_id = k), jsonb_build_object('step', 0));
end $$;

create or replace function public.quest_step(k uuid, to_step int, answer text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int; a text := lower(regexp_replace(coalesce(answer, ''), '[\s"''.!?״׳-]', '', 'g')); ok boolean;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select step into cur from public.kid_quest where kid_id = k;
  cur := coalesce(cur, 0);
  if to_step <= cur then return jsonb_build_object('ok', true, 'step', cur); end if;
  if to_step <> cur + 1 then return jsonb_build_object('ok', false, 'step', cur); end if;
  ok := case to_step
    when 2 then a = '43'
    when 6 then a = '54'
    when 7 then a = '14'
    when 8 then a = '32'
    when 9 then a in ('שעון', 'השעון', 'שעוןקיר')
    else true end;
  if not ok then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_quest (kid_id, step) values (k, to_step)
    on conflict (kid_id) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;

create or replace function public.claim_treasure(k uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('treasure:' || k));
  select * into q from public.kid_quest where kid_id = k;
  if q is null or q.step < 9 then raise exception 'עוד לא פתרתם את כל החידות של המפה'; end if;
  if q.treasure_at is not null then return jsonb_build_object('paid', 0, 'found_at', q.treasure_at); end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_quest set treasure_at = now(), updated_at = now() where kid_id = k;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, 1000, 'treasure', 'אי המטמון');
  return jsonb_build_object('paid', 1000, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.quest_get(uuid), public.quest_step(uuid, int, text), public.claim_treasure(uuid) to authenticated;
revoke execute on function public.quest_get(uuid), public.quest_step(uuid, int, text), public.claim_treasure(uuid) from anon;
