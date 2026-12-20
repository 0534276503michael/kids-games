-- 022: מסירים את ההמתנה של יום בתוך המשימה הרביעית של עיר העתיד.
-- אותה פונקציה fut_step כמו ב-021, רק בלי הבדיקה של יום חדש. אפשר להריץ שוב בלי בעיה.

create or replace function public.fut_step(k uuid, mi int, to_step int, answer text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur int; a text := lower(regexp_replace(coalesce(answer, ''), '[\s"''.,!?״׳-]', '', 'g')); ok boolean;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if mi < 1 or mi > 4 then return jsonb_build_object('ok', false, 'step', 0); end if;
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
    else true end;
  if not ok then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_future (kid_id, m, step) values (k, mi, to_step)
    on conflict (kid_id, m) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;
