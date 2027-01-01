-- Expand administrator feature controls from page-level toggles to the
-- individual application features and planner sub-features. New rows default
-- to enabled; existing rows are left untouched (on conflict do nothing).
insert into public.admin_feature_flags (feature_key, enabled, description) values
  ('animated-demos', true, 'SVG demonstrations of machines, free weights and bodyweight movements'),
  ('rest-timer', true, 'Rest timer with set durations during a session'),
  ('saved-schedules', true, 'Members can create and switch between named workout schedules'),
  ('planner-dates', true, 'Show calendar dates on planned sessions in the plan-ahead planner'),
  ('planner-notes', true, 'Members can attach a note to a planned session'),
  ('planner-quick-log', true, 'Start a planned session and log it straight from the planner'),
  ('featured-videos', true, 'Curated video guides in the exercise library'),
  ('weather-widget', true, 'Local weather summary on the dashboard'),
  ('goals-focus', true, 'Personal goal card and goal-focused stats'),
  ('themes', true, 'Members can switch appearance themes in settings')
on conflict (feature_key) do nothing;