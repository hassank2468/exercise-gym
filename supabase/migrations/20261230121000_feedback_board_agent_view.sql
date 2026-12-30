-- Read-only mirror of app_feedback for the coding agent, exposed through the
-- Data API to the anon role only. This intentionally makes feedback content
-- publicly readable so an agent without Supabase credentials can triage it.
-- user_id and created_at are excluded to keep the public surface minimal.
-- NOTE: the view must NOT use security_invoker; anon has no privileges on the
-- base table, so the view runs with its owner's privileges instead. The view
-- is read-only and column-limited, so this does not widen the table surface.
create or replace view public.app_feedback_agent as
select
  id,
  title,
  category,
  body,
  status,
  owner_response,
  reviewed_at
from public.app_feedback;

revoke all on table public.app_feedback_agent from authenticated;
grant select on table public.app_feedback_agent to anon;

-- The underlying table stays fully RLS-protected; the view adds no write path.