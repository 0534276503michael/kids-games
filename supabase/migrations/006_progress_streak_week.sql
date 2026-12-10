-- עולם המשחקים: שיאים לכל משחק, רצף ימים ואתגר יומי, דמות בסיס, וסיכום שבועי להורים

-- ===================== שיאים לכל משחק =====================
-- המשחק אומר לאיזה שיא שייכת התוצאה (למשל 'story-2' או 'mem-animals-8'), והשיא נשמר בשרת
alter table public.results add column if not exists best_key text;
alter table public.results drop constraint if exists results_best_key_check;
alter table public.results add constraint results_best_key_check check (best_key is null or best_key ~ '^[a-z0-9-]{1,40}$');

create or replace view public.kid_game_bests with (security_invoker = on) as
select kid_id, game, best_key, max(points)::int as best
from public.results
where best_key is not null and mode <> 'adjust'
group by kid_id, game, best_key;

-- ===================== רצף ימים ואתגר יומי =====================
-- רצף: כמה ימים ברצף (עד היום או אתמול) הילד שיחק. אתגר היום: לשחק ב-2 משחקים שונים = 5 מטבעות.
create or replace view public.kid_daily with (security_invoker = on) as
with d as (
  select distinct kid_id, (created_at at time zone 'Asia/Jerusalem')::date as day
  from public.results where mode <> 'adjust' and game <> 'parent'
), g as (
  select kid_id, day, day - (row_number() over (partition by kid_id order by day))::int as grp from d
), s as (
  select distinct on (kid_id) kid_id, max(day) as last_day, count(*)::int as len
  from g group by kid_id, grp order by kid_id, max(day) desc
)
select k.id as kid_id,
  case when s.last_day >= public._il_today() - 1 then s.len else 0 end as streak,
  coalesce(s.last_day = public._il_today(), false) as played_today,
  (select count(distinct r.game)::int from public.results r
    where r.kid_id = k.id and r.mode not in ('adjust', 'bonus') and r.game <> 'parent' and r.created_at >= public._il_day_start()) as games_today,
  exists (select 1 from public.coin_ledger c where c.kid_id = k.id and c.reason = 'daily' and c.created_at >= public._il_day_start()) as daily_done
from public.kids k left join s on s.kid_id = k.id;

create or replace function public.check_daily_for_result()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.mode in ('adjust', 'bonus') or new.game = 'parent' then return new; end if;
  if exists (select 1 from public.coin_ledger where kid_id = new.kid_id and reason = 'daily' and created_at >= public._il_day_start()) then return new; end if;
  if (select count(distinct game) from public.results where kid_id = new.kid_id and mode not in ('adjust', 'bonus') and game <> 'parent'
      and created_at >= public._il_day_start()) >= 2 then
    insert into public.coin_ledger (family_id, kid_id, amount, reason, note) values (new.family_id, new.kid_id, 5, 'daily', '🎯 אתגר היום');
  end if;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists results_check_daily on public.results;
create trigger results_check_daily after insert on public.results
  for each row execute function public.check_daily_for_result();

-- ===================== דמות בסיס (חינם) =====================
create or replace function public.set_avatar_base(k uuid, b text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare av jsonb;
begin
  if not public.can_act_for(k) then raise exception 'אין הרשאה'; end if;
  if b is not null and b not in ('🙂','😎','🤓','🥳','🤠','🐱','🐶','🦊','🐼','🐸','🐵','🦁','🐰','🐻','🐯','🐨','🐷','🐮','🦄','🐲','🤖','👽','👻','🐧') then
    raise exception 'דמות לא מוכרת';
  end if;
  update public.kids set avatar = case when b is null then avatar - 'base' else jsonb_set(avatar, '{base}', to_jsonb(b)) end
   where id = k returning avatar into av;
  return av;
end $$;

-- ===================== סיכום שבועי =====================
-- לכל ילד במשפחה: דקות, משחקים ונקודות בכל אחד מ-7 הימים האחרונים, משחקים לפי סוג, ומשימות שהושלמו
create or replace function public.family_week() returns jsonb
language sql stable set search_path = public as $$
  with days as (select generate_series(public._il_today() - 6, public._il_today(), interval '1 day')::date as day),
  kk as (select id, created_at from public.kids where family_id = public.my_family_id())
  select coalesce(jsonb_object_agg(kk.id, jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'seconds', coalesce((select seconds from public.kid_playtime p where p.kid_id = kk.id and p.day = d.day), 0),
        'plays', (select count(*) from public.results r where r.kid_id = kk.id and r.mode not in ('adjust', 'bonus') and (r.created_at at time zone 'Asia/Jerusalem')::date = d.day),
        'points', (select coalesce(sum(points), 0) from public.results r where r.kid_id = kk.id and r.mode <> 'adjust' and (r.created_at at time zone 'Asia/Jerusalem')::date = d.day)
      ) order by d.day) from days d),
    'games', (select coalesce(jsonb_object_agg(game, n), '{}'::jsonb) from (
        select game, count(*) as n from public.results r where r.kid_id = kk.id and r.mode not in ('adjust', 'bonus')
          and r.created_at >= public._il_day_start() - interval '6 days' group by game) x),
    'tasks_done', (select count(*) from public.kid_task_done t where t.kid_id = kk.id and t.day >= public._il_today() - 6)
  )), '{}'::jsonb)
  from kk
$$;

grant select on public.kid_game_bests, public.kid_daily to authenticated;
revoke execute on function public.check_daily_for_result() from public, anon, authenticated;
grant execute on function public.set_avatar_base(uuid, text), public.family_week() to authenticated;
revoke execute on function public.set_avatar_base(uuid, text), public.family_week() from anon;
