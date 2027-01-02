# Development and operations

## Local checks

Runtime sources are TypeScript (`app.ts`, `auth.ts`, `src/**/*.ts`). `npm run
check` type-checks and compiles them to `.js` beside the sources; the browser
still loads only the compiled `app.js`/`auth.js`/`src/**/*.js`, which are
gitignored. TypeScript is the single dev dependency. Run:

```powershell
npm install
npm run check
npm test
npm run qa
py -m http.server 4173
```

`npm run qa` (`scripts/qa.mjs`) runs the embedded QA gates: technical
(compilation), functional (the test suite), security (static scans for
secrets, code-execution vectors, and insecure URLs), and UX compliance
(accessibility attributes, reduced-motion handling, and date-time routing).
The Pages workflows run `npm run qa` before building the static site.

Set `config.js` from `config.example.js` only for local auth testing. Keep credentials and local config out of commits; the publishable Supabase key is public, but service-role keys are never safe for the browser.

## Adding a feature

1. Add pure business data/helpers in the matching `src/` module (TypeScript sources) and keep `app.ts` responsible for composition; run `npm run check` to compile before testing.
2. Add focused tests for validation, rendering, timezone boundaries, or persistence behavior that the feature changes.
3. If runtime modules are added, confirm `.github/workflows/deploy.yml` copies them.
4. If the schema changes, add a new migration and database test; do not make Pages deployment apply it.

## Reading feedback

Feedback can reach the coding agent through either route:

1. **Agent view (preferred):** apply
   `supabase/migrations/20261230121000_feedback_board_agent_view.sql` and then
   `supabase/migrations/20261230122000_feedback_location_and_accepted.sql`
   (which recreates the view with the `location` column). The view exposes
   title, category, body, location, status, and owner response — no user IDs —
   to the Data API `anon` role, so an agent can read feedback with the public
   publishable key. This makes feedback content publicly readable — apply it
   only if that trade-off is acceptable. The same migration adds an `accepted`
   review status and an optional `location` label produced by the cascading
   Section › Area › Element dropdowns in the feedback form
   (`src/data/feedback-sections.js`).
2. **Supabase MCP server:** `.mcp.json` defines the hosted Supabase MCP server
   scoped to this project. After signing in through the app's MCP settings,
   agents can query `app_feedback` directly with full user context.

## Feedback-to-GitHub mirroring

New rows in `app_feedback` are mirrored to GitHub issues (label `feedback`) so
the coding agent can read and act on user feedback. The pipeline is:

`app_feedback` INSERT → `mirror_feedback_to_github()` trigger → `pg_net` HTTP
POST → `feedback-github` edge function → GitHub issues API.

One-time setup (project owner only):

1. Apply the migration `supabase/migrations/20261230120000_feedback_github_mirror.sql`.
2. Deploy `supabase/functions/feedback-github` with JWT verification disabled
   (the shared secret header is the authorization), for example:
   `supabase functions deploy feedback-github --no-verify-jwt`.
3. Set edge function secrets:
   - `FEEDBACK_WEBHOOK_SECRET` — any long random string.
   - `GITHUB_TOKEN` — a fine-grained PAT limited to `hassank2468/exercise-gym`
     with **Issues: Read and write** only.
4. Store the same webhook secret in the database vault so the trigger can sign
   its calls (run once in the SQL editor):
   `select supabase_vault.vault.create_secret('<FEEDBACK_WEBHOOK_SECRET>', 'feedback_webhook_secret');`

The trigger function is `security definer` and executes only via the trigger;
client roles have no execute grant. Until the vault secret exists, inserts
succeed and the mirror is skipped with a warning. Database tests:
`supabase/tests/feedback_github_mirror_test.sql`.

## Admins, user sets, and feature flags

Admin status lives in `auth.users.raw_app_meta_data` (`app_metadata`) with
`"feedback_admin": "true"`, surfaced to the database through the
`is_app_admin()` helper and RLS. It is never taken from `user_metadata`, which
members can edit.

**Adding an administrator** (project owners only, SQL editor):

```sql
update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"feedback_admin":"true"}'::jsonb
 where email = 'member@example.com';
```

The new claim only reaches the user's token after they sign out and sign in
again (or after token refresh), so ask them to re-login. To revoke, set the
value back to `"false"` and have them re-login.

**User sets** group members (for example pilot users or trainers) so a feature
flag can be targeted at a set instead of every member or a single person. Sets,
membership, and per-set flag overrides are managed in the admin console
("Members and user sets"). A member can belong to several sets.

**Feature flags** resolve in this order for each member:

1. The member's individual override, if set.
2. Otherwise the flag from the user set whose override changed most recently
   among the sets the member belongs to.
3. Otherwise the global flag value.
4. If flags cannot be loaded (migration not applied, network failure), features
   fail open to their built-in default so a database problem never blanks the
   app.

Migrations: `20270102100000_unified_plan_session_names.sql` (seeds the
`unified-plan` and `session-names` flags) and
`20270102110000_admin_user_sets.sql` (user sets, per-set flags, per-member
overrides, and the `post-workout-review` flag). Post-workout reflections are
stored inside the member's saved workout state JSON, so they need no new
columns. Apply both with the SQL editor or `supabase db push`; the app
degrades gracefully until they exist.

## Release history

Update `src/data/release-history.ts` for every app release. Keep entries newest-first, record the source instant as UTC ISO 8601, and derive `APP_VERSION` from the newest entry. Minor versions increment the decimal; major versions increment the integer. User-facing release times are localized at render time and are not deployment timestamps.
