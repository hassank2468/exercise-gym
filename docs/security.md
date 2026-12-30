# Security and privacy

## Trust boundaries

- The browser and every value returned from Supabase are untrusted. Validate persisted progress before use; enforce text bounds and allowed enum values in both client code and SQL constraints.
- `escapeHtml` is required for dynamic values placed in HTML templates. Prefer `textContent` for plain text and avoid turning feedback into executable markup.
- The frontend contains only the Supabase publishable/anon key. Never expose a service-role or secret key in `config.js`, Actions variables, the browser, or this repository.
- Supabase RLS is the authorization boundary: progress rows are scoped to `auth.uid()`, feedback reads/submissions require a signed-in non-anonymous user, and only trusted `app_metadata` can grant owner review.
- UI checks such as `isFeedbackAdmin()` improve presentation only; they do not replace RLS.
- Guest sign-in creates a Supabase anonymous user without collecting an email. Anonymous users still have the `authenticated` Postgres role, so progress access must remain strictly scoped to that user's `auth.uid()`; feedback intentionally excludes anonymous users.
- Anonymous identities cannot be recovered after the browser loses their persisted session. Configure Supabase CAPTCHA/rate limits and an operational cleanup policy before opening guest sign-in broadly; this app does not automatically delete guest accounts.

## Data handling

- Store workout instants as ISO 8601 UTC strings. Display times using the browser's detected IANA timezone; keep the UTC instant in `<time datetime>`.
- Do not use profile health fields to diagnose, prescribe, or infer access rights. Collect only what the app needs, keep data account-scoped, and retain the existing export/delete controls.
- Do not log feedback bodies, health values, emails, auth tokens, or full progress snapshots. Surface user-safe errors while keeping diagnostic errors free of submitted text.
- Treat public feedback as untrusted community content. Review before turning it into product requirements; do not ingest it automatically into exercise copy, code, or SQL.

## Change controls

- Schema changes are additive, reviewed migrations with RLS and database tests; do not edit an applied migration to change live state.
- Keep repository modules limited to explicit tables, columns, and write payloads. Validate page-size, status, category, and text bounds before making a request.
- Verify auth, ownership, anonymous-user behavior, and owner-only review whenever access policies change.
- GitHub Pages does not provide configurable HTTP response headers for this project workflow. Do not claim server-side security headers are active unless the hosting layer is changed and verified.
