-- ==========================================================================
-- CYPO GLOBAL DIALOGUE — private Zoom link per session
-- Run once in Supabase → SQL Editor → paste → Run
--
-- The link is NOT in the public dialogue_events table. Logged-in participants
-- can only get it through get_dialogue_join_link(), and only while the session
-- is open (15 minutes before the start until it ends).
-- ==========================================================================

create table if not exists public.dialogue_event_links (
  event_id   uuid primary key references public.dialogue_events (id) on delete cascade,
  join_url   text not null check (join_url ~* '^https://([a-z0-9-]+\.)*zoom\.us/'),
  updated_at timestamptz default now()
);

alter table public.dialogue_event_links enable row level security;

-- Only Dialogue admins can read or change links directly
drop policy if exists "dialogue admins manage links" on public.dialogue_event_links;
create policy "dialogue admins manage links" on public.dialogue_event_links
  for all to authenticated using (public.is_dialogue_admin()) with check (public.is_dialogue_admin());

-- Logged-in users get the link only while the session is open
create or replace function public.get_dialogue_join_link(p_event uuid)
returns text
language sql stable security definer set search_path = public as $$
  select l.join_url
  from public.dialogue_event_links l
  join public.dialogue_events e on e.id = l.event_id
  where l.event_id = p_event
    and auth.uid() is not null
    and e.is_published
    and now() >= e.starts_at - interval '15 minutes'
    and now() <  e.starts_at + make_interval(mins => coalesce(e.duration_min, 60));
$$;

revoke all on function public.get_dialogue_join_link(uuid) from public, anon;
grant execute on function public.get_dialogue_join_link(uuid) to authenticated;
