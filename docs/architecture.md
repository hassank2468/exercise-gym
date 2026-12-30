# Architecture

Exercise App is a static, account-backed web app. It uses browser-native ES modules and a small set of pure JavaScript modules; there is no runtime framework, package dependency, or build-time transpilation.

## Module boundaries

| Area | Responsibility |
|---|---|
| `index.html`, `styles.css` | Accessible page shell, semantic forms/dialogs, and responsive presentation |
| `app.js` | App state, navigation, event delegation, view orchestration, and auth lifecycle |
| `auth.js` | Supabase client initialization from the public deployment config |
| `src/data/` | Immutable exercise catalog, app copy/status constants, and release history |
| `src/lib/` | Pure auth-session classification, HTML escaping, timezone-aware date formatting, and appearance preferences |
| `src/services/` | Narrow, allowlisted Supabase access for feedback and private progress |
| `src/ui/` | Reusable accessible SVG exercise demonstrations |
| `tests/` | Node built-in tests for formatters, catalogs, renderers, and repository boundaries |
| `supabase/migrations/`, `supabase/tests/` | Versioned database schema/RLS and database-level checks |

`app.js` deliberately remains the composition point for the current single-page UI. Extract additional features only when their state and dependencies form a clear boundary; avoid spreading one workflow across many thin modules.

## Data flow

1. `auth.js` initializes the Supabase client from `config.js`. The browser key is public and grants no access by itself.
2. The app loads a user's `user_progress` row and validates it through `loadState`/`sanitizeWorkout`.
3. Repository modules constrain client operations and payload fields. Supabase RLS remains authoritative for ownership and owner-only feedback review.
4. Immutable catalog data is rendered through the app; dynamic text is escaped or assigned with `textContent`.
5. Timestamps are stored as UTC instants and formatted for the browser's resolved IANA timezone.

## Build and deployment

GitHub Pages publishes `index.html`, `app.js`, `auth.js`, `styles.css`, and the complete `src/` module tree. The workflow runs syntax checks and unit tests before packaging. Supabase schema migrations are not applied by the Pages workflow; review and apply them separately to the intended Supabase project.

## Performance choices

- Keep the dependency-free static delivery and avoid a bundler until measured bundle or startup costs justify one.
- Cache `Intl.DateTimeFormat` instances with a bounded cache; route all local date rendering through that utility.
- Keep exercise/source data immutable, preserve paginated feedback reads, and avoid re-rendering or expanding data without a user action.
- Prefer targeted DOM updates and event delegation. Add profiling evidence before introducing memoization or more caching.
