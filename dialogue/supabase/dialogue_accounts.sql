-- ==========================================================================
-- CYPO GLOBAL DIALOGUE — participant accounts (run AFTER dialogue_tables.sql)
-- Supabase → SQL Editor → paste → Run
-- ==========================================================================

create table if not exists public.dialogue_participants (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  email       text not null,
  country     text not null,
  role        text not null check (role in ('parent', 'teacher', 'school', 'youth-leader', 'other')),
  child_name  text,
  child_age   int check (child_age is null or child_age between 2 and 18),
  created_at  timestamptz default now()
);

alter table public.dialogue_participants enable row level security;

-- Each person can create, read and update ONLY their own row
drop policy if exists "own row insert" on public.dialogue_participants;
create policy "own row insert" on public.dialogue_participants
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "own row read" on public.dialogue_participants;
create policy "own row read" on public.dialogue_participants
  for select to authenticated using (id = auth.uid());

drop policy if exists "own row update" on public.dialogue_participants;
create policy "own row update" on public.dialogue_participants
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Admins can see everyone who signed up (and remove them if needed)
drop policy if exists "admins read participants" on public.dialogue_participants;
create policy "admins read participants" on public.dialogue_participants
  for select to authenticated
  using (exists (select 1 from public.admins a where a.id = auth.uid()));

drop policy if exists "admins delete participants" on public.dialogue_participants;
create policy "admins delete participants" on public.dialogue_participants
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.id = auth.uid()));

-- Zoom details will go in a SEPARATE private table when we link Zoom,
-- so meeting IDs/passcodes are never readable by the public.
