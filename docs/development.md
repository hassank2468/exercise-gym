# Development and operations

## Local checks

The app has no install-time dependencies. Run:

```powershell
npm run check
npm test
py -m http.server 4173
```

Set `config.js` from `config.example.js` only for local auth testing. Keep credentials and local config out of commits; the publishable Supabase key is public, but service-role keys are never safe for the browser.

## Adding a feature

1. Add pure business data/helpers in the matching `src/` module and keep `app.js` responsible for composition.
2. Add focused tests for validation, rendering, timezone boundaries, or persistence behavior that the feature changes.
3. If runtime modules are added, confirm `.github/workflows/deploy.yml` copies them.
4. If the schema changes, add a new migration and database test; do not make Pages deployment apply it.

## Release history

Update `src/data/release-history.js` for every app release. Keep entries newest-first, record the source instant as UTC ISO 8601, and derive `APP_VERSION` from the newest entry. Minor versions increment the decimal; major versions increment the integer. User-facing release times are localized at render time and are not deployment timestamps.
