# Exercise App — beginner workout companion

A calm, responsive beginner workout planner for gym and home training. Choose a three- or four-day week and a distinct Strength, Bodyweight, or low-impact non-contact Boxercise plan. The exercise library separates Machines, Free weights, Bodyweight, and Boxercise, with guided demos, setup/form cues, set logging, a rest timer, account-synced workout history, an interactive calendar, and cautious progression guidance. Exercise video searches can be selected for Beginner, Intermediate, or Experienced levels; results are not verified or app-approved. A featured Dr. Josh, PT bodyweight video guide is also included. Signed-in members can share feedback for the app owner to review.

## Live app

[Open Exercise App](https://hassank2468.github.io/exercise-gym/)

The app branch deploys automatically through GitHub Actions. The app stays locked until its authentication backend is configured. Users can choose a private guest session without providing an email, or use Google, GitHub, or a one-time email link.

## Guest access and appearance

Guest sign-in creates a Supabase anonymous account and stores the session in the browser; it does not ask for an email or name. Guest progress is private, but the account cannot be recovered after signing out or clearing browser data. Export progress first if you need a copy. The community feedback board remains limited to permanent accounts. In Supabase, enable **Authentication → Sign In / Providers → Anonymous Sign-Ins** before enabling this option; configure CAPTCHA and rate limits for public use.

Choose **Device**, **Light**, **Dark**, **Forest**, **Ocean**, **Lavender**, **Rose**, or **Sunset** in **Your plan → App theme**. The preference is saved locally on that device and follows system light/dark changes when Device is selected.

## Version history

The current version is always visible in the top bar and opens the complete version history when clicked; **About & updates** remains in the account menu. History is maintained in `src/data/release-history.js`; keep `APP_VERSION` derived from the newest entry, preserve older entries, and store each `recordedAt` timestamp in UTC. Dates and times in the app, including release history, are formatted in the browser's IANA timezone; the UTC source remains in each `<time datetime>` value. Timestamps record code milestones, not necessarily deployment times. Minor releases increment the decimal (`1.8` → `1.9`); major releases increment the integer (`1.9` → `2.0`).

## Workout schedules and logging

Before a session, review the complete exercise list and adjust or remove items for that workout. Save up to 20 named schedules to use later; each can keep its own selected exercises, weekly frequency, session estimate, weight unit, sets, reps, load, duration, distance, speed, and rest defaults. Set/rep starting points are beginner-first and are not individualized by age, experience, or health. Load and pace are not prescribed, values never increase automatically, and optional post-workout logging lets you record what you actually completed without navigating the app while exercising.

## Shared feedback board

Apply `supabase/migrations/20261226201837_feedback_board.sql` in the Supabase SQL Editor after the app's initial database setup. The board is readable by signed-in members, never displays member email addresses, and allows only the app owner to update statuses or post review notes. Feedback text is shared with all signed-in members; users are asked not to include contact, health, or other sensitive information. Posts open on demand so the board stays scannable; status and type filters show the matching total and use the same authenticated, RLS-protected query.

To enable owner review controls, find the owner's user ID in **Authentication → Users**, then run this in the SQL Editor with that ID:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"feedback_admin": true}'::jsonb
where id = 'OWNER_AUTH_USER_UUID';
```

The owner must sign out and back in to refresh the trusted app-metadata claim. Never use user-editable `user_metadata` for this permission.

## Private accounts and sign-in setup

Workout plans, optional profile details, and history are stored in each signed-in user's Supabase progress row, not shared browser storage; row-level security restricts access to that user. The optional profile can hold a display name, age, weight/unit, and selected health considerations. Health details are self-reported, are not used to diagnose or prescribe loads, and remain removable through **Delete all my data**. The sign-in screen currently offers Google, GitHub, and passwordless email; each must be enabled and configured in the Supabase project. Add other sign-in buttons only after their providers have been configured and tested. OAuth provider client secrets belong in Supabase's provider settings, never in this repository or frontend.

To enable sign-in:

1. Create a Supabase project and run `supabase/migrations/20261226172000_create_user_progress.sql` in its SQL editor. Row-level security policies restrict every progress row to the authenticated user ID.
2. Enable the desired Auth providers in Supabase, including **Anonymous Sign-Ins** for guest access. Configure the site's URL and redirect allowlist for `https://hassank2468.github.io/exercise-gym/` and, for local use, `http://localhost:4173/`. Configure each OAuth provider's callback URL in its own developer console. Passwordless email also needs a working Supabase email provider/SMTP configuration. Anonymous sign-ins are rate-limited; configure CAPTCHA and a cleanup policy before broad public use.
3. If CAPTCHA protection is enabled in Supabase, configure the same provider's secret key in Supabase Auth, then add GitHub Actions Variables `SUPABASE_CAPTCHA_PROVIDER` (`hcaptcha` or `turnstile`) and `SUPABASE_CAPTCHA_SITE_KEY` (the provider's public site key). The public site key is included in the frontend; never put the provider's secret key, Supabase `service_role` key, or any other secret in this repository or frontend.
4. Add repository Actions variables named `SUPABASE_URL` and `SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions → Variables**. The anon/publishable key is expected to be public; never use a `service_role` or secret key in this frontend.
5. Run the **Deploy to GitHub Pages** workflow manually from the app branch after setting the variables. If the Supabase URL or anon key is absent, the deployed sign-in gate remains closed rather than falling back to unprotected local saving.

Sign out on shared devices. The account menu lets you download your data, remove one workout, clear workout history while retaining your plan, or delete all saved progress. Old browser-local history is not automatically imported into an account.

Use **Choose exercises** on the overview, weekly plan, or pre-workout check-in to add or remove optional movements individually without leaving the current screen. The Exercise Library remains available when you want to browse animated demos and full setup cues.

Exercise demos call out a movement-specific joint check and show the start, action, and slow return. Keep elbows, knees, shoulders, and hips comfortable and naturally aligned; never pull or force a joint into position. If you have health concerns or are under 18, involve a clinician (and a parent/guardian when appropriate) before starting; the app is not medical advice.

## Run locally

This is a dependency-free static app. From the repository directory, start any local static file server, for example:

```powershell
py -m http.server 4173
```

Then open `http://localhost:4173`. You can also open `index.html` directly in a modern browser.

Run the dependency-free syntax checks and unit tests with `npm run check` and `npm test`.

The interface uses system fonts and makes no third-party font requests. For local sign-in, copy `config.example.js` to the ignored `config.js` file and set `supabaseUrl` and `supabaseAnonKey`; leave them blank to keep the sign-in gate locked.

The interface uses a responsive, touch-ready layout: phone navigation stays near the thumb zone, tablet views use bottom navigation and flexible panels, and laptop and desktop layouts preserve a compact sidebar with scannable multi-column content. Controls have 44px minimum touch targets where practical, and the interface includes visible keyboard focus, a skip link, and `/` to focus exercise search. If the device loses network access, the app warns that account progress may not sync and retries the latest in-memory save after reconnection when a sync failure was detected; avoid refreshing or signing out until the sync status confirms your changes were saved.
