-- עולם המשחקים: שלב 1 — כמה משחקים וארנק מטבעות
-- עדכון שמוסיף בלבד: לא מוחק נתונים, והגרסה הישנה של האתר ממשיכה לעבוד.

-- 1. תוצאות של כמה משחקים
alter table public.results add column if not exists game text not null default 'maze';
alter table public.results add column if not exists level int;
alter table public.results alter column maze_size drop not null;
alter table public.results drop constraint if exists results_maze_size_check;
alter table public.results add constraint results_maze_size_check check (maze_size is null or maze_size between 4 and 99);
alter table public.results drop constraint if exists results_mode_check;
alter table public.results add constraint results_mode_check check (mode in ('build', 'solve', 'ready', 'bonus', 'play'));
alter table public.results drop constraint if exists results_game_check;
alter table public.results add constraint results_game_check check (game ~ '^[a-z][a-z0-9-]{1,30}$');

-- 2. ספר החשבונות של המטבעות
create table if not exists public.coin_ledger (
  id bigint generated always as identity primary key,
  family_id uuid not null references auth.users on delete cascade,
  kid_id uuid not null references public.kids on delete cascade,
  amount int not null,
  reason text not null check (reason in ('game', 'purchase', 'parent', 'daily')),
  game text,
  result_id bigint references public.results on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists coin_ledger_kid_idx on public.coin_ledger (kid_id, created_at);
create index if not exists coin_ledger_family_idx on public.coin_ledger (family_id);

alter table public.coin_ledger enable row level security;
drop policy if exists "coins: read own" on public.coin_ledger;
create policy "coins: read own" on public.coin_ledger
  for select to authenticated
  using (family_id = auth.uid());
-- אין הרשאת כתיבה מהדפדפן: רק השרת מוסיף מטבעות
revoke insert, update, delete on public.coin_ledger from anon, authenticated;
grant select on public.coin_ledger to authenticated;

-- 3. השרת מחליט כמה מטבעות שווה כל תוצאה
-- מטבע על כל 10 נקודות (לפחות 1), עד 100 ליום לכל ילד בכל משחק (לפי שעון ישראל)
create or replace function public.grant_coins_for_result()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  daily_cap constant int := 100;
  earned int;
  today int;
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem';
begin
  if new.points <= 0 then
    return new;
  end if;
  earned := greatest(1, round(new.points / 10.0)::int);
  select coalesce(sum(amount), 0) into today
    from public.coin_ledger
   where kid_id = new.kid_id and reason = 'game' and game = new.game and created_at >= day_start;
  earned := least(earned, greatest(0, daily_cap - today));
  if earned > 0 then
    insert into public.coin_ledger (family_id, kid_id, amount, reason, game, result_id)
    values (new.family_id, new.kid_id, earned, 'game', new.game, new.id);
  end if;
  return new;
end;
$$;
revoke execute on function public.grant_coins_for_result() from public, anon, authenticated;

drop trigger if exists results_grant_coins on public.results;
create trigger results_grant_coins
  after insert on public.results
  for each row execute function public.grant_coins_for_result();

-- 4. יתרה לכל ילד, ושיאים רק של משחק המבוכים
create or replace view public.kid_wallet with (security_invoker = on) as
select k.id as kid_id, coalesce(sum(c.amount), 0)::int as coins
from public.kids k
left join public.coin_ledger c on c.kid_id = k.id
group by k.id;

create or replace view public.kid_bests with (security_invoker = on) as
select kid_id, maze_size, max(points)::int as best
from public.results
where mode = 'ready' and game = 'maze'
group by kid_id, maze_size;

grant select on public.kid_wallet, public.kid_bests to authenticated;
