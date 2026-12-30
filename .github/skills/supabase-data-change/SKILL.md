---
name: supabase-data-change
description: Use when changing Supabase auth, progress/feedback data access, schema migrations, grants, or row-level security for Exercise App.
---

# Supabase data-change workflow

1. Read the current Supabase documentation and repository security guidance before changing the schema or authorization model.
2. Keep the browser limited to the publishable/anon key. Never place service-role credentials in frontend files or the Pages build.
3. Keep data operations in `src/services/`; allowlist tables, selected columns, filters, and update payloads. Validate bounds before requests.
4. Enforce ownership and trusted admin status in RLS. Never authorize from user-editable metadata or a UI-only check.
   Anonymous Supabase users also use the `authenticated` database role; scope their private data by `auth.uid()` and keep the feedback board restricted to permanent users.
5. Add a new migration rather than editing an applied migration. Include database tests for privileges, RLS, constraints, and write boundaries.
6. Do not apply a migration to a remote project as part of a static Pages deploy. Identify the target and use the repository's approved database workflow.
7. Run frontend checks and the available database tests; report when a live database check could not be performed.
