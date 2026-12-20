-- עולם המשחקים: המערב הפרוע (עולם 3) ומשימה חמישית בעיר העתיד.
-- הפרס של המשימה החמישית: סוס (פריט horse, לא נמכר). באורווה במערב קונים אוכפים (קטגוריה saddle).
-- אפשר להריץ שוב בלי בעיה. הפרטים של המשימה בכוונה לא מוסברים כאן.

alter table public.shop_items drop constraint if exists shop_items_category_check;
alter table public.shop_items add constraint shop_items_category_check
  check (category in ('hat', 'glasses', 'outfit', 'back', 'shoes', 'pet', 'bg', 'house', 'yard', 'furni', 'car', 'tool', 'horse', 'saddle'));

insert into public.shop_items (id, category, name, icon, style, price, sort, active) values
  ('horse', 'horse', 'סוס', '🐎', null, 99999, 99, false),
  ('saddle-brown', 'saddle', 'אוכף חום', '🏇', null, 150, 1, true),
  ('saddle-red', 'saddle', 'אוכף אדום', '🏇', null, 250, 2, true),
  ('saddle-blue', 'saddle', 'אוכף כחול', '🏇', null, 250, 3, true),
  ('saddle-gold', 'saddle', 'אוכף זהב', '🏇', null, 600, 4, true)
on conflict (id) do nothing;

-- משימה 5
alter table public.kid_future drop constraint if exists kid_future_m_check;
alter table public.kid_future add constraint kid_future_m_check check (m between 1 and 5);

create or replace function public.fut_max(m int) returns int language sql immutable as $$
  select case m when 1 then 6 when 2 then 9 when 3 then 9 when 4 then 9 when 5 then 8 else 0 end
$$;
create or replace function public.fut_prize(m int) returns int language sql immutable as $$
  select case m when 1 then 800 when 2 then 900 when 3 then 1000 when 4 then 1100 else 0 end
$$;

create or replace function public.fut_step(k uuid, mi int, to_step int, answer text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int; a text := lower(regexp_replace(coalesce(answer, ''), '[\s"''.,!?״׳-]', '', 'g')); ok boolean;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if mi < 1 or mi > 5 then return jsonb_build_object('ok', false, 'step', 0); end if;
  -- משימה נפתחת רק אחרי שהקודמת הושלמה
  if mi > 1 and not exists (select 1 from public.kid_future where kid_id = k and m = mi - 1 and done_at is not null) then
    return jsonb_build_object('ok', false, 'step', 0, 'locked', true); end if;
  perform pg_advisory_xact_lock(hashtext('fut:' || k || ':' || mi));
  select step into cur from public.kid_future where kid_id = k and m = mi;
  cur := coalesce(cur, 0);
  if to_step <= cur then return jsonb_build_object('ok', true, 'step', cur); end if;
  if to_step <> cur + 1 or to_step > public.fut_max(mi) then return jsonb_build_object('ok', false, 'step', cur); end if;
  ok := case
    when mi = 1 and to_step = 6 then a = '8631'
    when mi = 2 and to_step = 7 then a like '%קריסטל%'
    when mi = 3 and to_step = 3 then a = '20'
    when mi = 4 and to_step = 2 then a = '13'
    when mi = 4 and to_step = 8 then a like '%כוכבים%'
    when mi = 5 and to_step = 5 then a = '96'
    when mi = 5 and to_step = 8 then a like '%ברק%'
    else true end;
  if not ok then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_future (kid_id, m, step) values (k, mi, to_step)
    on conflict (kid_id, m) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;

create or replace function public.fut_claim(k uuid, mi int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid; prize int := public.fut_prize(mi); gift text := null; g text := case mi when 4 then 'skycar' when 5 then 'horse' else null end;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('fut:' || k || ':' || mi));
  select * into q from public.kid_future where kid_id = k and m = mi;
  if q is null or q.step < public.fut_max(mi) then raise exception 'המשימה עוד לא הושלמה'; end if;
  if q.done_at is not null then return jsonb_build_object('paid', 0, 'done_at', q.done_at); end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_future set done_at = now(), updated_at = now() where kid_id = k and m = mi;
  if prize > 0 then
    insert into public.coin_ledger (family_id, kid_id, amount, reason, note)
      values (fid, k, prize, 'mission', 'עיר העתיד: משימה ' || mi);
  end if;
  if g is not null and not exists (select 1 from public.kid_items where kid_id = k and item_id = g) then
    insert into public.kid_items (kid_id, item_id, family_id) values (k, g, fid);
    gift := g;
  end if;
  return jsonb_build_object('paid', prize, 'gift', gift, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;

grant execute on function public.fut_step(uuid, int, int, text), public.fut_claim(uuid, int) to authenticated;
revoke execute on function public.fut_step(uuid, int, int, text), public.fut_claim(uuid, int) from anon;
