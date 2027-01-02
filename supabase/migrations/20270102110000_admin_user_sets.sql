-- Named user sets (for example "Pilot users") so administrators can switch
-- features on or off for a group, alongside the existing global flags and
-- individual overrides. Authorization stays in RLS via is_app_admin();
-- member emails are never exposed to non-administrators.

create table public.admin_user_sets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
    check (char_length(btrim(name)) between 2 and 60),
  description text not null default ''
    check (char_length(description) <= 200),
  membership_mode text not null default 'manual'
    check (membership_mode in ('manual', 'all_admins')),
  created_at timestamptz not null default now()
);

create table public.admin_user_set_members (
  set_id uuid not null references public.admin_user_sets (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (set_id, user_id)
);

create table public.admin_feature_set_flags (
  feature_key text not null references public.admin_feature_flags (feature_key) on delete cascade,
  set_id uuid not null references public.admin_user_sets (id) on delete cascade,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (feature_key, set_id)
);

alter table public.admin_user_sets enable row level security;
alter table public.admin_user_set_members enable row level security;
alter table public.admin_feature_set_flags enable row level security;

revoke all on table public.admin_user_sets from public, anon, authenticated;
revoke all on table public.admin_user_set_members from public, anon, authenticated;
revoke all on table public.admin_feature_set_flags from public, anon, authenticated;

-- Signed-in members read set names and set-level flags so the app can
-- resolve their effective feature settings; membership rows are private
-- (a member sees only their own memberships) except for administrators.
grant select on table public.admin_user_sets to authenticated;
grant select on table public.admin_user_set_members to authenticated;
grant select on table public.admin_feature_set_flags to authenticated;

grant insert (name, description, membership_mode)
  on table public.admin_user_sets to authenticated;
grant update (name, description, membership_mode)
  on table public.admin_user_sets to authenticated;
grant delete on table public.admin_user_sets to authenticated;

grant insert (set_id, user_id)
  on table public.admin_user_set_members to authenticated;
grant delete on table public.admin_user_set_members to authenticated;

grant insert (feature_key, set_id, enabled, updated_at)
  on table public.admin_feature_set_flags to authenticated;
grant update (enabled, updated_at)
  on table public.admin_feature_set_flags to authenticated;
grant delete on table public.admin_feature_set_flags to authenticated;

create policy "Signed-in members can read user sets"
  on public.admin_user_sets for select to authenticated
  using (true);

create policy "Members see own set memberships; admins see all"
  on public.admin_user_set_members for select to authenticated
  using (user_id = auth.uid() or public.is_app_admin());

create policy "Signed-in members can read set-level flags"
  on public.admin_feature_set_flags for select to authenticated
  using (true);

create policy "Administrators manage user sets"
  on public.admin_user_sets for all to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

create policy "Administrators manage set memberships"
  on public.admin_user_set_members for all to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

create policy "Administrators manage set-level flags"
  on public.admin_feature_set_flags for all to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

-- Member management by email: the browser cannot read auth.users, so these
-- SECURITY DEFINER helpers perform the lookup after an explicit
-- administrator check inside the function body.

create function public.find_user_id_by_email(p_email text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
begin
  if not public.is_app_admin() then
    raise exception 'Only administrators can look up member accounts.';
  end if;
  select id into v_user_id
  from auth.users
  where lower(email) = lower(btrim(p_email))
  limit 1;
  if v_user_id is null then
    raise exception 'No signed-up member matches that email address.';
  end if;
  return v_user_id;
end;
$$;

create function public.add_user_to_set(p_set_id uuid, p_email text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
begin
  if not public.is_app_admin() then
    raise exception 'Only administrators can add set members.';
  end if;
  if exists (
    select 1 from public.admin_user_sets
    where id = p_set_id and membership_mode = 'all_admins'
  ) then
    raise exception 'That set joins members automatically; no manual adds needed.';
  end if;
  v_user_id := public.find_user_id_by_email(p_email);
  insert into public.admin_user_set_members (set_id, user_id)
  values (p_set_id, v_user_id)
  on conflict (set_id, user_id) do nothing;
  return v_user_id;
end;
$$;

create function public.remove_user_from_set(p_set_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Only administrators can remove set members.';
  end if;
  delete from public.admin_user_set_members
  where set_id = p_set_id and user_id = p_user_id;
end;
$$;

create function public.set_member_list(p_set_id uuid)
returns table(member_id uuid, member_email text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Only administrators can list set members.';
  end if;
  return query
    select m.user_id, u.email
    from public.admin_user_set_members m
    join auth.users u on u.id = m.user_id
    where m.set_id = p_set_id
    order by u.email;
end;
$$;

revoke all on function public.find_user_id_by_email(text) from public;
revoke all on function public.add_user_to_set(uuid, text) from public;
revoke all on function public.remove_user_from_set(uuid, uuid) from public;
revoke all on function public.set_member_list(uuid) from public;
grant execute on function public.find_user_id_by_email(text) to authenticated;
grant execute on function public.add_user_to_set(uuid, text) to authenticated;
grant execute on function public.remove_user_from_set(uuid, uuid) to authenticated;
grant execute on function public.set_member_list(uuid) to authenticated;

-- Seed the two built-in sets administrators expect on day one.
insert into public.admin_user_sets (name, description, membership_mode) values
  ('Administrators', 'Every account with administrator access joins automatically', 'all_admins'),
  ('Pilot users', 'A limited-release group you choose', 'manual')
on conflict (name) do nothing;

-- The new post-workout reflection also ships as a switchable feature.
insert into public.admin_feature_flags (feature_key, description) values
  ('post-workout-review', 'Members can note what went well and what to improve after each session')
on conflict (feature_key) do nothing;