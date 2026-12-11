-- עולם המשחקים: שערים בין העולמות של האחים.
-- כל ילד בוחר "קוד כניסה" (4 ספרות) לעולם שלו ונותן אותו למי שהוא רוצה. בלי קוד, השער סגור.
-- הקוד נשמר מוצפן, ואף אחד לא יכול לקרוא אותו, רק לבדוק אותו (עם הגבלה על ניסיונות).

create table if not exists public.kid_gate (
  kid_id uuid primary key references public.kids on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  code_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.kid_gate enable row level security;
revoke all on public.kid_gate from anon, authenticated;

create or replace function public.set_gate_code(k uuid, code text)
returns void language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select family_id into fid from public.kids where id = k;
  if code is null then delete from public.kid_gate where kid_id = k; return; end if;
  if code !~ '^[0-9]{4}$' then raise exception 'הקוד צריך להיות 4 ספרות'; end if;
  insert into public.kid_gate (kid_id, family_id, code_hash) values (k, fid, extensions.crypt(code, extensions.gen_salt('bf')))
  on conflict (kid_id) do update set code_hash = excluded.code_hash, updated_at = now();
end $$;

-- למי במשפחה יש קוד (כדי להראות שער נעול או "עוד אין קוד")
create or replace function public.gates_with_code()
returns setof uuid language sql stable security definer set search_path = public as $$
  select kid_id from public.kid_gate where family_id = public.my_family_id()
$$;

create or replace function public.open_gate(target uuid, code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare h text; key text := 'gate:' || coalesce(auth.uid()::text, '') || ':' || target;
begin
  if not exists (select 1 from public.kids where id = target and family_id = public.my_family_id()) then raise exception 'אין הרשאה'; end if;
  perform public._check_attempts(key);
  select code_hash into h from public.kid_gate where kid_id = target;
  if h is not null and h = extensions.crypt(coalesce(code, ''), h) then return true; end if;
  perform public._fail_attempt(key);
  return false;
end $$;

grant execute on function public.set_gate_code(uuid, text), public.gates_with_code(), public.open_gate(uuid, text) to authenticated;
revoke execute on function public.set_gate_code(uuid, text), public.gates_with_code(), public.open_gate(uuid, text) from anon;
