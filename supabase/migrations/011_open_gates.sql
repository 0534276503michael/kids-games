-- עולם המשחקים: ילד שלא בחר קוד כניסה, העולם שלו פתוח לביקור. מי שבחר קוד, צריך את הקוד.
create or replace function public.open_gate(target uuid, code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare h text; key text := 'gate:' || coalesce(auth.uid()::text, '') || ':' || target;
begin
  if not exists (select 1 from public.kids where id = target and family_id = public.my_family_id()) then raise exception 'אין הרשאה'; end if;
  select code_hash into h from public.kid_gate where kid_id = target;
  if h is null then return true; end if;            -- אין קוד: פתוח
  perform public._check_attempts(key);
  if h = extensions.crypt(coalesce(code, ''), h) then return true; end if;
  perform public._fail_attempt(key);
  return false;
end $$;
