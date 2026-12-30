-- Structured feedback: an optional "location" label (Section › Subsection ›
-- Element) and an explicit "accepted" review status.

alter table public.app_feedback
  add column if not exists location text
  check (location is null or char_length(btrim(location)) between 3 and 160);

alter table public.app_feedback
  drop constraint if exists app_feedback_status_check;

alter table public.app_feedback
  add constraint app_feedback_status_check
  check (status in ('open', 'under_review', 'planned', 'deployed', 'cancelled', 'accepted'));

revoke all on table public.app_feedback from public, anon, authenticated;
grant select (id, user_id, title, category, body, location, status, owner_response, created_at)
  on table public.app_feedback to authenticated;
grant insert (user_id, title, category, body, location)
  on table public.app_feedback to authenticated;
grant update (status, owner_response, reviewed_at)
  on table public.app_feedback to authenticated;

-- Keep the read-only agent view in sync with the new column. The view must
-- be dropped and recreated because CREATE OR REPLACE cannot insert a
-- column in the middle of the existing column list.
drop view if exists public.app_feedback_agent;

create view public.app_feedback_agent as
  select id, title, category, body, location, status, owner_response, reviewed_at
  from public.app_feedback;

revoke all on public.app_feedback_agent from public, authenticated;
grant select on public.app_feedback_agent to anon;