create table public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 4 and 120),
  category text not null check (category in ('bug', 'idea', 'improvement', 'other')),
  body text not null check (char_length(btrim(body)) between 10 and 2000),
  status text not null default 'open'
    check (status in ('open', 'under_review', 'planned', 'deployed', 'cancelled')),
  owner_response text not null default ''
    check (char_length(owner_response) <= 2000),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index app_feedback_created_at_id_idx
  on public.app_feedback (created_at desc, id desc);

alter table public.app_feedback enable row level security;

revoke all on table public.app_feedback from public, anon, authenticated;
grant select (id, user_id, title, category, body, status, owner_response, created_at)
  on table public.app_feedback to authenticated;
grant insert (user_id, title, category, body)
  on table public.app_feedback to authenticated;
grant update (status, owner_response, reviewed_at)
  on table public.app_feedback to authenticated;

create policy "Signed-in members can read feedback"
  on public.app_feedback
  for select
  to authenticated
  using (coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false');

create policy "Signed-in members can submit feedback"
  on public.app_feedback
  for insert
  to authenticated
  with check (
    coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
    and user_id = (select auth.uid())
  );

create policy "App owner can review feedback"
  on public.app_feedback
  for update
  to authenticated
  using (
    coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
    and (select auth.jwt() -> 'app_metadata' ->> 'feedback_admin') = 'true'
  )
  with check (
    coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
    and (select auth.jwt() -> 'app_metadata' ->> 'feedback_admin') = 'true'
  );