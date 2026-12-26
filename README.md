# Form — beginner gym companion

A calm, responsive gym planner and workout tracker for people getting started. It includes a weekly schedule, clear animated posture illustrations, 12 optional machine and free-weight movements popular in many UK gyms, exercise setup/form cues, set logging, a rest timer, account-synced workout history, an interactive calendar, an animated weekly progress chart, and cautious progression guidance. The five-exercise starter routine stays unchanged unless you add optional movements.

## Live app

[Open Form](https://hassank2468.github.io/exercise-gym/)

The app branch deploys automatically through GitHub Actions. The app stays locked until its authentication backend is configured.

## Private accounts and sign-in setup

Workout plans and history are stored in Supabase, not shared browser storage. The sign-in screen currently offers Google, GitHub, and passwordless email; each must be enabled and configured in the Supabase project. Add other sign-in buttons only after their providers have been configured and tested. OAuth provider client secrets belong in Supabase's provider settings, never in this repository or frontend.

To enable sign-in:

1. Create a Supabase project and run `supabase/migrations/20261226172000_create_user_progress.sql` in its SQL editor. Row-level security policies restrict every progress row to the authenticated user ID.
2. Enable the desired Auth providers in Supabase. Configure the site's URL and redirect allowlist for `https://hassank2468.github.io/exercise-gym/` and, for local use, `http://localhost:4173/`. Configure each OAuth provider's callback URL in its own developer console. Passwordless email also needs a working Supabase email provider/SMTP configuration.
3. Add repository Actions variables named `SUPABASE_URL` and `SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions → Variables**. The anon/publishable key is expected to be public; never use a `service_role` or secret key in this frontend.
4. Run the **Deploy to GitHub Pages** workflow manually from the app branch after setting the variables. If they are absent, the deployed sign-in gate remains closed rather than falling back to unprotected local saving.

Sign out on shared devices. The account menu lets you download your data, remove one workout, clear workout history while retaining your plan, or delete all saved progress. Old browser-local history is not automatically imported into an account.

Use **Choose exercises** on the overview, weekly plan, or pre-workout check-in to add or remove optional movements individually without leaving the current screen. The Exercise Library remains available when you want to browse animated demos and full setup cues.

Exercise demos call out a movement-specific joint check and show the start, action, and slow return. Keep elbows, knees, shoulders, and hips comfortable and naturally aligned; never pull or force a joint into position.

## Run locally

This is a dependency-free static app. From the repository directory, start any local static file server, for example:

```powershell
py -m http.server 4173
```

Then open `http://localhost:4173`. You can also open `index.html` directly in a modern browser.

The interface uses system fonts and makes no third-party font requests. For local sign-in, copy `config.example.js` to the ignored `config.js` file and set `supabaseUrl` and `supabaseAnonKey`; leave them blank to keep the sign-in gate locked.
