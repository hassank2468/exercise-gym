begin;

select plan(10);

select has_table('public', 'app_feedback', 'shared feedback table exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.app_feedback'::regclass),
  'row-level security is enabled'
);

select policies_are(
  'public',
  'app_feedback',
  array[
    'Signed-in members can read feedback',
    'Signed-in members can submit feedback',
    'App owner can review feedback'
  ],
  'only the intended feedback policies exist'
);

select ok(
  not has_table_privilege('anon', 'public.app_feedback', 'select')
  and not has_table_privilege('anon', 'public.app_feedback', 'insert')
  and not has_table_privilege('anon', 'public.app_feedback', 'update'),
  'anonymous users have no table privileges'
);

select ok(
  has_column_privilege('authenticated', 'public.app_feedback', 'user_id', 'select')
  and has_column_privilege('authenticated', 'public.app_feedback', 'body', 'select')
  and has_column_privilege('authenticated', 'public.app_feedback', 'owner_response', 'select'),
  'signed-in members can read the community board'
);

select ok(
  has_column_privilege('authenticated', 'public.app_feedback', 'user_id', 'insert')
  and has_column_privilege('authenticated', 'public.app_feedback', 'title', 'insert')
  and not has_column_privilege('authenticated', 'public.app_feedback', 'status', 'insert')
  and not has_column_privilege('authenticated', 'public.app_feedback', 'owner_response', 'insert'),
  'members can submit feedback but cannot set its status or owner response'
);

select ok(
  has_column_privilege('authenticated', 'public.app_feedback', 'status', 'update')
  and has_column_privilege('authenticated', 'public.app_feedback', 'owner_response', 'update')
  and not has_column_privilege('authenticated', 'public.app_feedback', 'body', 'update'),
  'only review fields can be updated by authenticated users'
);

select ok(
  not has_table_privilege('authenticated', 'public.app_feedback', 'delete'),
  'feedback cannot be deleted through the client API'
);

select ok(
  (select count(*) = 6 from pg_constraint
   where conrelid = 'public.app_feedback'::regclass and contype = 'c'),
  'category, status, location, and field-length constraints exist'
);

select ok(
  has_table_privilege('anon', 'public.app_feedback_agent', 'select')
  and not exists (
    select 1 from pg_attribute
    where attrelid = 'public.app_feedback_agent'::regclass
      and attname in ('user_id', 'created_at')
      and not attisdropped
  ),
  'agent view is readable and omits user identity columns'
);

select * from finish();
rollback;
