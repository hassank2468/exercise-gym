begin;

select plan(12);

select has_table('public', 'admin_feature_flags', 'admin_feature_flags exists');
select has_table('public', 'admin_feature_overrides', 'admin_feature_overrides exists');
select has_table('public', 'admin_curated_links', 'admin_curated_links exists');

select policies_are(
  'public',
  'admin_feature_flags',
  array[
    'Signed-in members can read feature flags',
    'Administrators can create feature flags',
    'Administrators can update feature flags',
    'Administrators can delete feature flags'
  ],
  'feature flags expose read and admin-only writes'
);

select policies_are(
  'public',
  'admin_curated_links',
  array[
    'Signed-in members can read curated links',
    'Administrators can create curated links',
    'Administrators can update curated links',
    'Administrators can delete curated links'
  ],
  'curated links expose read and admin-only writes'
);

select has_column_privilege(
  'authenticated',
  'public.admin_feature_flags',
  'feature_key',
  'select',
  'authenticated can read feature flags'
);

select is(
  has_column_privilege('anon', 'public.admin_feature_flags', 'feature_key', 'select'),
  false,
  'anon cannot read feature flags'
);

select is(
  (select count(*) from public.admin_feature_flags),
  15,
  'the migrations seed the fifteen shipped feature flags'
);

select is(
  (select count(*) from public.admin_feature_flags
    where feature_key in ('animated-demos', 'rest-timer', 'saved-schedules', 'planner-dates', 'planner-notes',
                          'planner-quick-log', 'featured-videos', 'weather-widget', 'goals-focus', 'themes')),
  10,
  'the expanded feature-control migration seeds the individual feature flags'
);

select is(
  (select bool_and(enabled) from public.admin_feature_flags),
  true,
  'every shipped feature starts enabled'
);

select lives_ok(
  $$insert into public.admin_curated_links (section, url, label) values ('demo', 'https://www.youtube.com/results?search_query=squat', 'Squat guide')$$,
  'a valid YouTube link inserts'
);

select throws_ok(
  $$insert into public.admin_curated_links (section, url, label) values ('demo', 'https://example.com/video', 'Bad link')$$,
  '23514',
  null,
  'non-YouTube links are rejected'
);

select finish();

rollback;