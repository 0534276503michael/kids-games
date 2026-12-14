-- בסוף המשימה השלישית השוטרת נותנת מצפן (אם עוד אין). מחזיר גם gift: 'compass' אם ניתן עכשיו
create or replace function public.heist_claim(k uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q record; fid uuid; gift text := null;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  perform pg_advisory_xact_lock(hashtext('heist:' || k));
  select * into q from public.kid_heist where kid_id = k;
  if q is null or q.step < 5 then raise exception 'המשימה עוד לא הושלמה'; end if;
  if q.done_at is not null then return jsonb_build_object('paid', 0, 'done_at', q.done_at); end if;
  select family_id into fid from public.kids where id = k;
  update public.kid_heist set done_at = now(), updated_at = now() where kid_id = k;
  insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (fid, k, 600, 'mission', 'הכתר של העירייה');
  if not exists (select 1 from public.kid_items where kid_id = k and item_id = 'compass') then
    insert into public.kid_items (kid_id, item_id, family_id) values (k, 'compass', fid);
    gift := 'compass';
  end if;
  return jsonb_build_object('paid', 600, 'gift', gift, 'coins', (select coins from public.kid_wallet where kid_id = k));
end $$;
