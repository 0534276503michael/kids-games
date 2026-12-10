-- עולם המשחקים: משימות מההורים והגבלת זמן משחק
--
--   kid_tasks       משימה שהורה נותן לילד: "לשחק 3 פעמים בזיכרון" או "לצבור 100 נקודות בהבנת הנקרא",
--                   פעם אחת או כל יום, עם פרס במטבעות (לא חובה).
--   kid_task_done   מתי כל משימה הושלמה (למשימה יומית: שורה לכל יום).
--   kid_limits      הגבלות הזמן של כל ילד: דקות ביום, דקות ברצף, ודקות הפסקה בין רצף לרצף.
--   kid_playtime    כמה שניות שיחק כל ילד בכל יום (ומתנות זמן מההורים).
--   kid_session     הרצף הנוכחי: כמה זמן ברצף ומתי היה המשחק האחרון.
--
-- רק השרת כותב לטבלאות האלה, דרך פונקציות שבודקות הרשאה. הזמן נמדד רק כשמשחקים בתוך משחק.

-- ===================== משימות =====================
alter table public.coin_ledger drop constraint if exists coin_ledger_reason_check;
alter table public.coin_ledger add constraint coin_ledger_reason_check check (reason in ('game', 'purchase', 'parent', 'daily', 'task'));

create table if not exists public.kid_tasks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  kid_id uuid not null references public.kids on delete cascade,
  game text not null check (game ~ '^[a-z][a-z0-9-]{1,30}$'),      -- 'any' = כל משחק
  goal text not null check (goal in ('plays', 'points')),
  target int not null check (target between 1 and 10000),
  reward int not null default 0 check (reward between 0 and 500),
  repeat text not null default 'once' check (repeat in ('once', 'daily')),
  note text check (char_length(note) <= 60),
  created_at timestamptz not null default now()
);
create index if not exists kid_tasks_kid_idx on public.kid_tasks (kid_id);

create table if not exists public.kid_task_done (
  task_id uuid not null references public.kid_tasks on delete cascade,
  day date not null,
  family_id uuid not null references public.families on delete cascade,
  kid_id uuid not null references public.kids on delete cascade,
  done_at timestamptz not null default now(),
  primary key (task_id, day)
);

create or replace function public._il_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jerusalem')::date $$;
create or replace function public._il_day_start() returns timestamptz
language sql stable as $$ select date_trunc('day', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem' $$;

-- ההתקדמות במשימה: כמה פעמים שיחק / כמה נקודות צבר מאז שהמשימה ניתנה (או מתחילת היום, במשימה יומית)
-- רצה בהרשאות של מי שקורא (בתצוגה: רק התוצאות של המשפחה שלו)
create or replace function public._task_progress(t public.kid_tasks) returns int
language sql stable set search_path = public as $$
  select coalesce(case when t.goal = 'plays' then count(*) else sum(r.points) end, 0)::int
  from public.results r
  where r.kid_id = t.kid_id and (t.game = 'any' or r.game = t.game) and r.mode not in ('adjust', 'bonus')
    and r.created_at >= case when t.repeat = 'daily' then public._il_day_start() else t.created_at end
$$;

create or replace view public.kid_task_status with (security_invoker = on) as
select t.id, t.kid_id, t.game, t.goal, t.target, t.reward, t.repeat, t.note, t.created_at,
  public._task_progress(t) as progress,
  exists (select 1 from public.kid_task_done d where d.task_id = t.id and (t.repeat = 'once' or d.day = public._il_today())) as done
from public.kid_tasks t;

-- אחרי כל תוצאה: בודקים אם הילד השלים משימה, ואם כן נותנים את הפרס (פעם אחת, או פעם ביום)
create or replace function public.check_tasks_for_result()
returns trigger language plpgsql security definer set search_path = public as $$
declare t public.kid_tasks; d date := public._il_today();
begin
  if new.mode in ('adjust', 'bonus') then return new; end if;
  for t in select * from public.kid_tasks where kid_id = new.kid_id and (game = 'any' or game = new.game) loop
    if exists (select 1 from public.kid_task_done where task_id = t.id and (t.repeat = 'once' or day = d)) then continue; end if;
    if public._task_progress(t) >= t.target then
      insert into public.kid_task_done (task_id, day, family_id, kid_id) values (t.id, d, t.family_id, t.kid_id)
      on conflict do nothing;
      if found and t.reward > 0 then
        insert into public.coin_ledger (family_id, kid_id, amount, reason, game, note)
        values (t.family_id, t.kid_id, t.reward, 'task', new.game, left('📋 ' || coalesce(t.note, 'משימה'), 100));
      end if;
    end if;
  end loop;
  return new;
exception when others then
  return new;   -- תקלה במשימות לעולם לא תמנע שמירת תוצאה
end $$;
drop trigger if exists results_check_tasks on public.results;
create trigger results_check_tasks after insert on public.results
  for each row execute function public.check_tasks_for_result();

create or replace function public.add_kid_task(k uuid, g text, gl text, tgt int, rew int, rep text, nt text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid := public.my_family_id(); tid uuid;
begin
  if not (public.is_parent() and exists (select 1 from public.kids where id = k and family_id = fid)) then
    raise exception 'רק הורה יכול לתת משימות';
  end if;
  if (select count(*) from public.kid_tasks where kid_id = k) >= 20 then raise exception 'אפשר עד 20 משימות לכל ילד'; end if;
  insert into public.kid_tasks (family_id, kid_id, game, goal, target, reward, repeat, note)
  values (fid, k, g, gl, tgt, coalesce(rew, 0), coalesce(rep, 'once'), nullif(left(trim(nt), 60), ''))
  returning id into tid;
  return tid;
end $$;

create or replace function public.delete_kid_task(task uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parent() then raise exception 'רק הורה יכול למחוק משימות'; end if;
  delete from public.kid_tasks where id = task and family_id = public.my_family_id();
end $$;

-- ===================== הגבלת זמן =====================
create table if not exists public.kid_limits (
  kid_id uuid primary key references public.kids on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  daily_minutes int check (daily_minutes between 1 and 1440),
  session_minutes int check (session_minutes between 1 and 600),
  break_minutes int check (break_minutes between 1 and 1440),
  updated_at timestamptz not null default now()
);
create table if not exists public.kid_playtime (
  kid_id uuid not null references public.kids on delete cascade,
  day date not null,
  family_id uuid not null references public.families on delete cascade,
  seconds int not null default 0,
  bonus int not null default 0,
  primary key (kid_id, day)
);
create table if not exists public.kid_session (
  kid_id uuid primary key references public.kids on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  session_seconds int not null default 0,
  last_tick timestamptz
);

-- המצב של ילד עכשיו: כמה נשאר היום, כמה נשאר ברצף, והאם הוא בהפסקה
-- רצף מתאפס אחרי הפסקה באורך שההורים קבעו (בלי הגבלת הפסקה: אחרי 10 דקות בלי משחק)
create or replace function public._play_status(k uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l public.kid_limits; p public.kid_playtime; s public.kid_session;
  brk int; sess int := 0; daily_left int; sess_left int; wait_until timestamptz; reason text;
begin
  select * into l from public.kid_limits where kid_id = k;
  select * into p from public.kid_playtime where kid_id = k and day = public._il_today();
  select * into s from public.kid_session where kid_id = k;
  brk := coalesce(l.break_minutes, 10) * 60;
  if s.last_tick is not null and now() - s.last_tick < make_interval(secs => brk) then sess := s.session_seconds; end if;
  if l.daily_minutes is not null then daily_left := l.daily_minutes * 60 + coalesce(p.bonus, 0) - coalesce(p.seconds, 0); end if;
  if l.session_minutes is not null then sess_left := l.session_minutes * 60 - sess; end if;
  if daily_left is not null and daily_left <= 0 then
    reason := 'daily'; wait_until := (public._il_today() + 1)::timestamp at time zone 'Asia/Jerusalem';
  elsif sess_left is not null and sess_left <= 0 then
    reason := 'session'; wait_until := s.last_tick + make_interval(secs => brk);
  end if;
  return jsonb_build_object(
    'daily_minutes', l.daily_minutes, 'session_minutes', l.session_minutes, 'break_minutes', l.break_minutes,
    'used_today', coalesce(p.seconds, 0), 'bonus_today', coalesce(p.bonus, 0),
    'daily_left', daily_left, 'session_left', sess_left,
    'blocked', reason is not null, 'reason', reason, 'wait_until', wait_until, 'now', now());
end $$;

create or replace function public.play_status(k uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  return public._play_status(k);
end $$;

-- המכשיר מדווח כל חצי דקה כמה זמן שיחקו. השרת מגביל את הדיווח לפי השעון שלו.
create or replace function public.play_tick(k uuid, seconds_played int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare fid uuid; st jsonb; s public.kid_session; inc int; brk int;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  select family_id into fid from public.kids where id = k;
  perform pg_advisory_xact_lock(hashtext('play:' || k::text));
  st := public._play_status(k);
  if (st->>'blocked')::boolean then return st; end if;
  select * into s from public.kid_session where kid_id = k;
  inc := least(greatest(coalesce(seconds_played, 0), 0), 40);
  if s.last_tick is not null then inc := least(inc, ceil(extract(epoch from now() - s.last_tick))::int + 2); end if;
  if inc <= 0 then return st; end if;
  insert into public.kid_playtime (kid_id, day, family_id, seconds) values (k, public._il_today(), fid, inc)
  on conflict (kid_id, day) do update set seconds = public.kid_playtime.seconds + inc;
  select coalesce(break_minutes, 10) * 60 into brk from public.kid_limits where kid_id = k;
  brk := coalesce(brk, 600);
  insert into public.kid_session (kid_id, family_id, session_seconds, last_tick) values (k, fid, inc, now())
  on conflict (kid_id) do update set
    session_seconds = case when public.kid_session.last_tick is null or now() - public.kid_session.last_tick >= make_interval(secs => brk)
                           then inc else public.kid_session.session_seconds + inc end,
    last_tick = now();
  return public._play_status(k);
end $$;

create or replace function public.set_kid_limits(k uuid, daily int, sess int, brk int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare fid uuid := public.my_family_id();
begin
  if not (public.is_parent() and exists (select 1 from public.kids where id = k and family_id = fid)) then
    raise exception 'רק הורה יכול להגביל זמן';
  end if;
  if sess is not null and brk is null then raise exception 'כשמגבילים זמן ברצף צריך לקבוע גם הפסקה'; end if;
  insert into public.kid_limits (kid_id, family_id, daily_minutes, session_minutes, break_minutes, updated_at)
  values (k, fid, daily, sess, brk, now())
  on conflict (kid_id) do update set daily_minutes = daily, session_minutes = sess, break_minutes = brk, updated_at = now();
  return public._play_status(k);
end $$;

-- מתנה מההורים: עוד דקות להיום, וגם מסיימים את ההפסקה
create or replace function public.give_play_time(k uuid, minutes int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare fid uuid := public.my_family_id();
begin
  if not (public.is_parent() and exists (select 1 from public.kids where id = k and family_id = fid)) then
    raise exception 'רק הורה יכול לתת זמן';
  end if;
  if minutes not between 1 and 240 then raise exception 'בין 1 ל-240 דקות'; end if;
  insert into public.kid_playtime (kid_id, day, family_id, bonus) values (k, public._il_today(), fid, minutes * 60)
  on conflict (kid_id, day) do update set bonus = public.kid_playtime.bonus + minutes * 60;
  update public.kid_session set session_seconds = 0 where kid_id = k;
  return public._play_status(k);
end $$;

-- ===================== הרשאות =====================
alter table public.kid_tasks enable row level security;
alter table public.kid_task_done enable row level security;
alter table public.kid_limits enable row level security;
alter table public.kid_playtime enable row level security;
alter table public.kid_session enable row level security;

drop policy if exists "tasks: family reads" on public.kid_tasks;
create policy "tasks: family reads" on public.kid_tasks for select to authenticated using (family_id = public.my_family_id());
drop policy if exists "task done: family reads" on public.kid_task_done;
create policy "task done: family reads" on public.kid_task_done for select to authenticated using (family_id = public.my_family_id());
drop policy if exists "limits: family reads" on public.kid_limits;
create policy "limits: family reads" on public.kid_limits for select to authenticated using (family_id = public.my_family_id());
drop policy if exists "playtime: family reads" on public.kid_playtime;
create policy "playtime: family reads" on public.kid_playtime for select to authenticated using (family_id = public.my_family_id());

revoke all on public.kid_tasks, public.kid_task_done, public.kid_limits, public.kid_playtime, public.kid_session from anon;
revoke insert, update, delete on public.kid_tasks, public.kid_task_done, public.kid_limits, public.kid_playtime, public.kid_session from authenticated;
revoke all on public.kid_session from authenticated;
grant select on public.kid_tasks, public.kid_task_done, public.kid_limits, public.kid_playtime to authenticated;
grant select on public.kid_task_status to authenticated;

revoke execute on function public.check_tasks_for_result(), public._play_status(uuid) from public, anon, authenticated;
revoke execute on function public._task_progress(public.kid_tasks) from anon;
grant execute on function public.add_kid_task(uuid, text, text, int, int, text, text), public.delete_kid_task(uuid),
  public.play_status(uuid), public.play_tick(uuid, int), public.set_kid_limits(uuid, int, int, int), public.give_play_time(uuid, int)
  to authenticated;
revoke execute on function public.add_kid_task(uuid, text, text, int, int, text, text), public.delete_kid_task(uuid),
  public.play_status(uuid), public.play_tick(uuid, int), public.set_kid_limits(uuid, int, int, int), public.give_play_time(uuid, int)
  from anon;
