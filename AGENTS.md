# Repository guidance

## Architecture

- Keep the app dependency-light and deployable as static files. Use native ES modules; do not add a framework or bundler without a measured need.
- Keep static exercise and release data in `src/data/`, pure formatting and escaping helpers in `src/lib/`, backend access in `src/services/`, and reusable visual demonstrations in `src/ui/`.
- Keep `app.js` as the application coordinator. Move code into a module when it has a clear boundary and can be tested independently.
- Keep user-facing dates and times routed through `src/lib/date-time.js`. Persist instants as ISO 8601 UTC strings; display them in the browser's resolved IANA timezone.

## Security and data integrity

- Treat all profile, feedback, and database values as untrusted. Prefer `textContent`; escape every dynamic value interpolated into HTML with `escapeHtml`.
- Never put a Supabase service-role/secret key in frontend code or repository variables used by the static build. A publishable/anon key is public; database RLS is the authorization boundary.
- Keep ownership checks and admin authorization in Supabase RLS. Do not authorize using user-editable `user_metadata`.
- Keep database reads and writes in `src/services/`. Use fixed table/column allowlists and validate bounds at both client and database layers.
- Add new migrations; never rewrite an applied migration or discard existing user changes. Include RLS and focused database tests for exposed tables.
- Do not let user feedback directly change exercise instructions, safety copy, executable code, or database schema.

## Exercise content

- Keep beginner guidance safe, conservative, and consistent with the supplied source material. Do not add diagnosis or individualized medical advice.
- Use stable, unique exercise IDs. Keep movement cues, categories, demos, and library metadata aligned.
- Progression remains optional and user-controlled; never increase load or difficulty automatically.

## Validation

- Run `npm run check` and `npm test` for frontend changes.
- Keep test coverage focused on introduced behavior and data/security boundaries.
- The Pages workflow copies the root shell and `src/`; update that artifact step when adding runtime modules.
- Every user-facing feature ships behind a feature flag (global, user set, or individual member); follow `.github/skills/feature-flags/`.
- See `docs/architecture.md`, `docs/security.md`, and the project skills in `.github/skills/` (exercise content, feature flags, release versioning, Supabase data changes, UX polish) for the fuller procedures.
