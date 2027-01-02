-- Unified Plan Ahead view and member-configurable session names.
-- Both ship as feature flags so administrators can switch the classic
-- weekly plan layout back on without a rollback.

insert into public.admin_feature_flags (feature_key, description) values
  ('unified-plan', 'Plan Ahead becomes the single planning hub; disable to restore the classic weekly plan layout'),
  ('session-names', 'Members can rename their two weekly sessions with clearer names')
on conflict (feature_key) do nothing;