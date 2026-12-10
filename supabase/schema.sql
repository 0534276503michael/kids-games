-- קרב מבוכים: מבנה מסד הנתונים
-- מריצים פעם אחת ב-Supabase: SQL Editor -> New query -> מדביקים הכול -> Run
-- כל משפחה = משתמש אחד (ההורה שהתחבר עם Google). כל משפחה רואה רק את הילדים והתוצאות שלה.

create table if not exists public.kids (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);
create index if not exists kids_family_idx on public.kids (family_id);

create table if not exists public.results (
  id bigint generated always as identity primary key,
  family_id uuid not null default auth.uid() references auth.users on delete cascade,
  kid_id uuid not null references public.kids on delete cascade,
  mode text not null check (mode in ('build', 'solve', 'ready', 'bonus')),
  maze_size int not null check (maze_size between 4 and 99),
  points int not null check (points between 0 and 5000),
  solved boolean,
  seconds_left int,
  steps int,
  created_at timestamptz not null default now()
);
create index if not exists results_family_idx on public.results (family_id, created_at desc);
create index if not exists results_kid_idx on public.results (kid_id);

alter table public.kids enable row level security;
alter table public.results enable row level security;

drop policy if exists "kids: own family" on public.kids;
create policy "kids: own family" on public.kids
  for all to authenticated
  using (family_id = auth.uid())
  with check (family_id = auth.uid());

drop policy if exists "results: read own" on public.results;
create policy "results: read own" on public.results
  for select to authenticated
  using (family_id = auth.uid());

drop policy if exists "results: insert own" on public.results;
create policy "results: insert own" on public.results
  for insert to authenticated
  with check (
    family_id = auth.uid()
    and exists (select 1 from public.kids k where k.id = kid_id and k.family_id = auth.uid())
  );

drop policy if exists "results: delete own" on public.results;
create policy "results: delete own" on public.results
  for delete to authenticated
  using (family_id = auth.uid());

-- סיכום לכל ילד: סך נקודות ומספר משחקים
create or replace view public.kid_stats with (security_invoker = on) as
select k.id,
       coalesce(sum(r.points), 0)::int as total,
       (count(r.id) filter (where r.mode in ('solve', 'ready')))::int as games
from public.kids k
left join public.results r on r.kid_id = k.id
group by k.id;

-- שיא אישי לכל ילד בכל גודל של מבוך מוכן
create or replace view public.kid_bests with (security_invoker = on) as
select kid_id, maze_size, max(points)::int as best
from public.results
where mode = 'ready'
group by kid_id, maze_size;

grant select, insert, update, delete on public.kids to authenticated;
grant select, insert, delete on public.results to authenticated;
grant select on public.kid_stats, public.kid_bests to authenticated;
