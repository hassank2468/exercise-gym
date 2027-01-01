-- Administrator controls: global feature flags, per-user (pilot) overrides,
-- and curated YouTube/demo links. Authorization comes from app_metadata
-- (raw_user_meta_data is user-editable and must never authorize anything).

create function public.is_app_admin() returns boolean
language sql
stable
as $$
  select coalesce(((auth.jwt() -> 'app_metadata') ->> 'feedback_admin') = 'true', false);
$$;

create table public.admin_feature_flags (
  feature_key text primary key
    check (char_length(btrim(feature_key)) between 2 and 60),
  enabled boolean not null default true,
  description text not null default ''
    check (char_length(description) <= 300),
  updated_at timestamptz not null default now()
);

create table public.admin_feature_overrides (
  feature_key text not null
    references public.admin_feature_flags (feature_key) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (feature_key, user_id)
);

create table public.admin_curated_links (
  id uuid primary key default gen_random_uuid(),
  section text not null
    check (char_length(btrim(section)) between 2 and 80),
  url text not null
    check (char_length(url) between 12 and 500)
    check (url like 'https://www.youtube.com/%' or url like 'https://youtu.be/%'),
  label text not null default ''
    check (char_length(label) <= 120),
  sort_order integer not null default 0
    check (sort_order between 0 and 999),
  created_at timestamptz not null default now()
);

create index admin_curated_links_section_idx
  on public.admin_curated_links (section, sort_order);

alter table public.admin_feature_flags enable row level security;
alter table public.admin_feature_overrides enable row level security;
alter table public.admin_curated_links enable row level security;

-- Every signed-in user reads flags and curated links so the app can apply
-- administrators' choices; only administrators may write. Overrides are
-- private: a user sees only their own rows, administrators see all.
revoke all on table public.admin_feature_flags from public, anon, authenticated;
revoke all on table public.admin_feature_overrides from public, anon, authenticated;
revoke all on table public.admin_curated_links from public, anon, authenticated;

grant select on table public.admin_feature_flags to authenticated;
grant insert (feature_key, enabled, description, updated_at)
  on table public.admin_feature_flags to authenticated;
grant update (enabled, description, updated_at)
  on table public.admin_feature_flags to authenticated;
grant delete on table public.admin_feature_flags to authenticated;

grant select on table public.admin_feature_overrides to authenticated;
grant insert (feature_key, user_id, enabled, updated_at)
  on table public.admin_feature_overrides to authenticated;
grant update (enabled, updated_at)
  on table public.admin_feature_overrides to authenticated;
grant delete on table public.admin_feature_overrides to authenticated;

grant select on table public.admin_curated_links to authenticated;
grant insert (section, url, label, sort_order, created_at)
  on table public.admin_curated_links to authenticated;
grant update (section, url, label, sort_order)
  on table public.admin_curated_links to authenticated;
grant delete on table public.admin_curated_links to authenticated;

create policy "Signed-in members can read feature flags"
  on public.admin_feature_flags for select to authenticated
  using (true);

create policy "Administrators can create feature flags"
  on public.admin_feature_flags for insert to authenticated
  with check ((select public.is_app_admin()));

create policy "Administrators can update feature flags"
  on public.admin_feature_flags for update to authenticated
  using ((select public.is_app_admin()))
  with check ((select public.is_app_admin()));

create policy "Administrators can delete feature flags"
  on public.admin_feature_flags for delete to authenticated
  using ((select public.is_app_admin()));

create policy "Administrators and owners can read their overrides"
  on public.admin_feature_overrides for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_app_admin())
  );

create policy "Administrators can create feature overrides"
  on public.admin_feature_overrides for insert to authenticated
  with check ((select public.is_app_admin()));

create policy "Administrators can update feature overrides"
  on public.admin_feature_overrides for update to authenticated
  using ((select public.is_app_admin()))
  with check ((select public.is_app_admin()));

create policy "Administrators can delete feature overrides"
  on public.admin_feature_overrides for delete to authenticated
  using ((select public.is_app_admin()));

create policy "Signed-in members can read curated links"
  on public.admin_curated_links for select to authenticated
  using (true);

create policy "Administrators can create curated links"
  on public.admin_curated_links for insert to authenticated
  with check ((select public.is_app_admin()));

create policy "Administrators can update curated links"
  on public.admin_curated_links for update to authenticated
  using ((select public.is_app_admin()))
  with check ((select public.is_app_admin()));

create policy "Administrators can delete curated links"
  on public.admin_curated_links for delete to authenticated
  using ((select public.is_app_admin()));

-- Defaults keep every shipped feature visible even before administrators act.
insert into public.admin_feature_flags (feature_key, enabled, description) values
  ('exercise-library', true, 'Exercise library page with demos, filters and muscle guidance'),
  ('feedback-board', true, 'Community feedback board'),
  ('bodyweight-style', true, 'Bodyweight training style option'),
  ('boxercise-style', true, 'Boxercise training style option'),
  ('youtube-demos', true, 'YouTube demonstration search links on exercise cards');