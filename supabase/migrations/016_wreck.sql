-- אי המטמון: התחנה הרביעית (הספינה הטרופה) היא עכשיו טיפוס על קרשים עד האת, בלי חידה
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
    else true end;
  if not ok then return jsonb_build_object('ok', false, 'step', cur); end if;
  insert into public.kid_quest (kid_id, step) values (k, to_step)
    on conflict (kid_id) do update set step = excluded.step, updated_at = now();
  return jsonb_build_object('ok', true, 'step', to_step);
end $$;
