-- Mirrors new feedback rows to GitHub issues via the feedback-github edge function.
-- One-time setup before this trigger can deliver:
--   1. Deploy supabase/functions/feedback-github (verify_jwt disabled; the shared
--      secret header is the authorization).
--   2. Set edge function secrets FEEDBACK_WEBHOOK_SECRET and GITHUB_TOKEN.
--   3. Run once in the SQL editor:
--        select supabase_vault.vault.create_secret(
--          '<same value as FEEDBACK_WEBHOOK_SECRET>',
--          'feedback_webhook_secret'
--        );

create extension if not exists pg_net with schema extensions;

create or replace function public.mirror_feedback_to_github()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
  request_id bigint;
begin
  select decrypted_secret into secret
  from supabase_vault.vault.decrypted_secrets
  where name = 'feedback_webhook_secret'
  limit 1;

  if secret is null then
    raise warning 'feedback_webhook_secret not configured; skipping GitHub mirror for feedback %', new.id;
    return new;
  end if;

  select extensions.net.http_post(
    url := 'https://dtbpljkslzozwytamsqc.supabase.co/functions/v1/feedback-github',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-feedback-webhook-secret', secret
    ),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', 'app_feedback',
      'record', to_jsonb(new)
    ),
    timeout_milliseconds := 10000
  ) into request_id;

  return new;
end;
$$;

-- The function is only invoked by the trigger; never call it directly.
revoke execute on function public.mirror_feedback_to_github() from public, anon, authenticated;

create trigger app_feedback_mirror_github
  after insert on public.app_feedback
  for each row
  execute function public.mirror_feedback_to_github();