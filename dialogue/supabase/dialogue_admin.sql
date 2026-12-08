-- ==========================================================================
-- CYPO GLOBAL DIALOGUE — separate Dialogue admins (run AFTER dialogue_tables.sql
-- and dialogue_accounts.sql). Supabase → SQL Editor → paste → Run
-- ==========================================================================

-- 1. Who is a Dialogue admin (separate from the main CYPO `admins` table)
create table if not exists public.dialogue_admins (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  created_at timestamptz default now()
);
alter table public.dialogue_admins enable row level security;

-- An admin can see their own row (the admin page uses this to check access)
drop policy if exists "dialogue admin reads self" on public.dialogue_admins;
create policy "dialogue admin reads self" on public.dialogue_admins
  for select to authenticated using (id = auth.uid());

-- Helper used by the rules below (security definer avoids policy loops)
create or replace function public.is_dialogue_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dialogue_admins where id = auth.uid());
$$;
grant execute on function public.is_dialogue_admin() to authenticated;

-- 2. Hand Dialogue management to Dialogue admins only
drop policy if exists "admins manage countries" on public.dialogue_countries;
drop policy if exists "dialogue admins manage countries" on public.dialogue_countries;
create policy "dialogue admins manage countries" on public.dialogue_countries
  for all to authenticated using (public.is_dialogue_admin()) with check (public.is_dialogue_admin());

drop policy if exists "admins manage events" on public.dialogue_events;
drop policy if exists "dialogue admins manage events" on public.dialogue_events;
create policy "dialogue admins manage events" on public.dialogue_events
  for all to authenticated using (public.is_dialogue_admin()) with check (public.is_dialogue_admin());

drop policy if exists "admins read interest" on public.dialogue_interest;
drop policy if exists "dialogue admins read interest" on public.dialogue_interest;
create policy "dialogue admins read interest" on public.dialogue_interest
  for select to authenticated using (public.is_dialogue_admin());

drop policy if exists "admins read participants" on public.dialogue_participants;
drop policy if exists "admins delete participants" on public.dialogue_participants;
drop policy if exists "dialogue admins read participants" on public.dialogue_participants;
create policy "dialogue admins read participants" on public.dialogue_participants
  for select to authenticated using (public.is_dialogue_admin());
drop policy if exists "dialogue admins delete participants" on public.dialogue_participants;
create policy "dialogue admins delete participants" on public.dialogue_participants
  for delete to authenticated using (public.is_dialogue_admin());

-- ==========================================================================
-- 3. MAKE SOMEONE A DIALOGUE ADMIN (do this once per admin)
--    a) Authentication → Users → "Add user" → "Create new user":
--       enter their email + a password, tick "Auto Confirm User", Create.
--    b) Then run this, with their email and name:
-- ==========================================================================
-- insert into public.dialogue_admins (id, full_name)
-- select id, 'Admin Name' from auth.users where email = 'admin@example.com';
--
-- To remove an admin:
-- delete from public.dialogue_admins where id = (select id from auth.users where email = 'admin@example.com');
