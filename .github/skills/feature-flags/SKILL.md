# Feature flag workflow

Use whenever a new user-facing feature is added, or an existing behaviour changes, so it can be switched on or off without redeploying.

1. Every user-facing feature ships as an `admin_feature_flags` row: register the key in `ADMIN_FEATURE_DEFAULTS` in `app.ts` with a member-facing label, description and an "when off" note, and gate the behaviour with `featureEnabled("<key>")`.
2. Support all three scopes: a global flag for everyone, a per-user-set flag for groups such as pilot users, and a per-member override for individuals. Resolution order is member override, then the most recently changed user-set flag the member belongs to, then the global flag.
3. Fail open: when the flags tables are missing or the load fails, features default to on so a database problem never blanks the app. Keep `loadAdminControls` fault-tolerant for tables whose migration has not run yet.
4. Turning a feature off must never delete member data. Keep stored fields (for example workout reflections) sanitized on load regardless of flag state, so re-enabling a feature shows past data again.
5. Database changes follow the supabase-data-change skill: new idempotent migrations, RLS preserved as the authorization boundary, admin-only writes, no rewrites of applied migrations.
6. The admin console must expose the feature: a toggle card with an audience picker (Everyone / a user set / specific members) and the off-behaviour note.
7. Add wiring assertions to `tests/app-wiring.test.js`, run `npm run qa` and `npm test`, and mention the flag in the release history entry.