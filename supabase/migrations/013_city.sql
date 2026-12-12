-- עולם המשחקים: העיר. רכבים לקנייה, ועבודות קטנות (שליח, מונית) שמשלמות מטבעות.
-- את הכסף על עבודה מחשב השרת: סכום קבוע, לפחות 25 שניות בין עבודה לעבודה, ועד 60 מטבעות ביום מעבודות.

alter table public.shop_items drop constraint if exists shop_items_category_check;
alter table public.shop_items add constraint shop_items_category_check
  check (category in ('hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg', 'house', 'yard', 'furni', 'car'));

alter table public.coin_ledger drop constraint if exists coin_ledger_reason_check;
alter table public.coin_ledger add constraint coin_ledger_reason_check check (reason in ('game', 'purchase', 'parent', 'daily', 'task', 'job'));

insert into public.shop_items (id, category, name, icon, style, price, sort) values
  ('car-scooter', 'car', 'קטנוע',           '🛵', null, 120, 1),
  ('car-jeep',    'car', 'ג''יפ שטח',         '🚙', null, 250, 2),
  ('car-sport',   'car', 'מכונית מרוץ',      '🏎️', null, 400, 3),
  ('car-icecream','car', 'משאית גלידה',      '🍦', null, 350, 4),
  ('car-fire',    'car', 'כבאית',            '🚒', null, 500, 5),
  ('car-monster', 'car', 'מכונית מפלצת',     '🛻', null, 600, 6)
on conflict (id) do nothing;

create or replace function public.city_job_done(k uuid, job text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare fid uuid; pay int; today int; last timestamptz; cap int := 60;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  pay := case job when 'delivery' then 6 when 'taxi' then 8 else null end;
  if pay is null then raise exception 'עבודה לא מוכרת'; end if;
  select family_id into fid from public.kids where id = k;
  perform pg_advisory_xact_lock(hashtext('job:' || k));
  select coalesce(sum(amount), 0), max(created_at) into today, last
    from public.coin_ledger where kid_id = k and reason = 'job' and created_at >= public._il_day_start();
  if last is not null and last > now() - interval '25 seconds' then return jsonb_build_object('paid', 0, 'why', 'fast'); end if;
  pay := least(pay, cap - today);
  if pay <= 0 then return jsonb_build_object('paid', 0, 'why', 'cap'); end if;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, pay, 'job', job);
  return jsonb_build_object('paid', pay, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.city_job_done(uuid, text) to authenticated;
revoke execute on function public.city_job_done(uuid, text) from anon;
