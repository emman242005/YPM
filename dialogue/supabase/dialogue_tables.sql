-- ==========================================================================
-- CYPO GLOBAL DIALOGUE — tables for youngpeacemakers.com/dialogue
-- Run once in Supabase → SQL Editor (project esstgjzxmxhlefiyvonh)
-- ==========================================================================

-- 1. Participating countries (drives the world map)
--    iso_numeric = 3-digit ISO 3166-1 numeric code, e.g. Cameroon = '120',
--    Nigeria = '566', Kenya = '404', United States = '840', United Kingdom = '826'
create table if not exists public.dialogue_countries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  iso_numeric text not null unique check (iso_numeric ~ '^[0-9]{3}$'),
  status      text not null default 'participating' check (status in ('host', 'participating')),
  joined_at   date default current_date,
  created_at  timestamptz default now()
);

-- 2. Upcoming live dialogues
create table if not exists public.dialogue_events (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  pillar       text check (pillar in ('peace', 'conflict-resolution', 'emotional-regulation')),
  starts_at    timestamptz not null,
  duration_min int default 60,
  -- No meeting link here on purpose: this table is publicly readable.
  -- Children join only through the logged-in portal (Peace Dialogue Room, next phase).
  audience     text default 'Children 3–13 with parents/teachers',
  is_published boolean not null default true,
  created_at   timestamptz default now()
);

-- 3. "Join the Global Dialogue" sign-ups from the homepage
create table if not exists public.dialogue_interest (
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null,
  email      text not null,
  country    text not null,
  role       text not null check (role in ('parent', 'school', 'educator', 'youth-leader', 'organisation', 'other')),
  message    text,
  created_at timestamptz default now()
);

-- ---------- Row Level Security ----------
alter table public.dialogue_countries enable row level security;
alter table public.dialogue_events    enable row level security;
alter table public.dialogue_interest  enable row level security;

-- Public can READ countries and published events
drop policy if exists "public read countries" on public.dialogue_countries;
create policy "public read countries" on public.dialogue_countries
  for select using (true);

drop policy if exists "public read published events" on public.dialogue_events;
create policy "public read published events" on public.dialogue_events
  for select using (is_published = true);

-- Public can only INSERT a sign-up (cannot read anyone else's)
drop policy if exists "public submit interest" on public.dialogue_interest;
create policy "public submit interest" on public.dialogue_interest
  for insert with check (true);

-- Only users listed in public.admins can manage (parents/teachers cannot)
drop policy if exists "admins manage countries" on public.dialogue_countries;
create policy "admins manage countries" on public.dialogue_countries
  for all to authenticated
  using (exists (select 1 from public.admins a where a.id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.id = auth.uid()));

drop policy if exists "admins manage events" on public.dialogue_events;
create policy "admins manage events" on public.dialogue_events
  for all to authenticated
  using (exists (select 1 from public.admins a where a.id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.id = auth.uid()));

drop policy if exists "admins read interest" on public.dialogue_interest;
create policy "admins read interest" on public.dialogue_interest
  for select to authenticated
  using (exists (select 1 from public.admins a where a.id = auth.uid()));

-- ---------- Seed: only the one fact we know for sure ----------
insert into public.dialogue_countries (name, iso_numeric, status)
values ('Cameroon', '120', 'host')
on conflict (iso_numeric) do nothing;

-- Add real participating countries like this (one line each):
-- insert into public.dialogue_countries (name, iso_numeric) values ('Nigeria', '566');
-- Add a live dialogue like this (time in UTC; Cameroon = UTC+1):
-- insert into public.dialogue_events (title, description, pillar, starts_at)
-- values ('<title>', '<one-line description>', 'emotional-regulation', '<YYYY-MM-DD HH:MM:00+00>');
