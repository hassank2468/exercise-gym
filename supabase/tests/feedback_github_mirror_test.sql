begin;

select plan(6);

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.app_feedback'::regclass
      and tgname = 'app_feedback_mirror_github'
      and not tgisinternal
  ),
  'feedback rows trigger the GitHub mirror'
);

select ok(
  (select prosecdef from pg_proc
   where oid = 'public.mirror_feedback_to_github()'::regprocedure),
  'the mirror function is security definer so it can read the vault secret'
);

select ok(
  not has_function_privilege('anon', 'public.mirror_feedback_to_github()', 'execute')
  and not has_function_privilege('authenticated', 'public.mirror_feedback_to_github()', 'execute'),
  'the mirror function cannot be called by client roles'
);

select ok(
  exists (
    select 1 from pg_extension where extname = 'pg_net'
  ),
  'pg_net is installed for the outbound webhook call'
);

select ok(
  (select tgtype::int & 8 > 0 from pg_trigger
   where tgrelid = 'public.app_feedback'::regclass and tgname = 'app_feedback_mirror_github'),
  'the mirror trigger fires after insert'
);

select ok(
  not exists (
    select 1 from pg_policies
    where tablename = 'app_feedback'
      and policyname ilike '%mirror%'
  ),
  'mirroring does not add new table policies'
);

select * from finish();
rollback;