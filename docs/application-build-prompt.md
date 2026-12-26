# Master application build prompt

Use the prompt below to build or substantially rebuild Exercise App. It consolidates the full v1.0–v1.9 product scope by user journey and engineering concern, not by release order. Treat features introduced later as launch requirements, not a future roadmap.

```text
You are a senior product designer and frontend engineer. Build Exercise App: a polished, responsive, beginner-first gym and home exercise companion that helps a person start safely, learn movements, follow a practical routine, and see their progress without pressure.

Treat every requirement below as part of the initial product scope. Do not defer authentication, safety, accessibility, privacy, exercise categories, feedback, release history, themes, or maintainable architecture merely because they appeared in later historical releases. First inspect the repository, its instructions, existing stack, and user-provided source documents. Preserve existing user changes. Implement the working application in the project's conventions, then run the checks that are available. Do not claim a live integration or deployment unless you verify it.

## 1. Product and experience

- Make the app calm, encouraging, clear, mobile-first, and responsive from phone through desktop. Use plain language, low-friction navigation, legible type, strong contrast, keyboard access, semantic controls, and visible focus states.
- The persona starts as a beginner and advances only when ready. Make each workout step understandable: what to do, how to set up, what the movement should feel like, how to return, and when to stop. Use helpful, accessible SVG/CSS demonstrations of equipment, body position, and movement; respect reduced-motion preferences.
- Include a dashboard, weekly plan, exercise library, workout/session flow, progress tracking, account/privacy controls, feedback board, and app/version history.
- Offer selectable appearances: follow device light/dark mode, Light, Dark, Forest, Ocean, Lavender, Rose, and Sunset. Remember the choice on the device; when Device is selected, follow OS appearance changes.

## 2. Onboarding, sign-in, and personal settings

- Offer configured Google, GitHub, and passwordless email sign-in, plus Supabase anonymous guest sign-in that requires no email, name, or other sign-in PII.
- If CAPTCHA protection is enabled in Supabase Auth, render the configured hCaptcha or Cloudflare Turnstile widget for guest sign-in, pass its token with `signInAnonymously({ options: { captchaToken } })`, and handle loading failures, expiry, reset, and retry clearly.
- Explain guest tradeoffs before entry and before sign-out: guest progress is private to its anonymous account, but the identity cannot be recovered after sign-out or browser data is cleared. Provide export guidance; do not imply guest data automatically transfers to a permanent account.
- Clearly distinguish guest access from a permanent account. Guests can use private workout and tracking features, but the shared feedback board is restricted to permanent signed-in users.
- Let users optionally set a display name, a personal goal (including custom text), weekly target (three or four days), gym/home location, Strength/Bodyweight/Boxercise training style, age, body weight and units, and health considerations.
- Make age, weight, display name, and health details optional. Explain that they are not used to diagnose, calculate a prescription, or automatically change loads or exercises. Give conservative clinician/guardian guidance where appropriate.

## 3. Training plans and exercise library

- Provide distinct Strength, Bodyweight, and low-impact, non-contact Boxercise plans. The library must separately filter Machines, Free weights, Bodyweight, and Boxercise; do not bury one category inside another.
- Start with a manageable three-day weekly plan, Monday/Wednesday/Friday or Tuesday/Thursday/Saturday as supported by the source material. Offer a four-day Monday/Tuesday/Thursday/Saturday option only when the user is comfortable; advise making the back-to-back day light or skipping it if still very sore.
- Include Session A with about ten easy/moderate minutes on an elliptical and Session B with about five easy minutes walking on a treadmill. Incline stays adjustable and starts flat/easy: source documents conflict between 12% and 2.0%, so do not prescribe either value as a default.
- Include two to three minutes of gentle mobility (arm circles, shoulder rolls, torso twists, shallow hip hinges, easy knee bends), a controlled main workout, a gentle roughly five-minute cooldown, and an optional twenty-minute walk home. Durations are estimates: one source describes about 35–40 minutes in the gym and another 50–60 minutes including rest/setup; explain this instead of promising an exact duration.
- Retain the five original beginner machine examples and cues: lat pulldown about 11 kg; chest press about 9 kg with only the smallest add-on when appropriate; leg press described as “third weight down” only as a machine-specific starting reference to confirm with an instructor; seated row about 9 kg, with setting 4 treated as a possible seat/pad adjustment—not a load—and confirmed on the machine; bicep curl about 9 kg with the smallest add-on when appropriate. These are source-specific examples, not universal prescriptions. Preserve a sensible exercise order without claiming that differing source-document orders are medically significant.
- The original machine routine uses three sets of ten. Teach controlled effort (about two seconds) and return (about two to three seconds), about 45–60 seconds rest between most sets, 60–90 seconds for leg press, and roughly 1.5–2 minutes between exercises. Encourage the user to select a comfortable load and ask an instructor to check machine setup.
- Include home strength and optional free-weight choices, bodyweight movements, and Boxercise movements as separate options. Users can add/remove optional exercises from their plan without losing the library or leaving the current workflow.
- For each movement, show setup, posture/alignment, hand/wrist placement, range of motion, breathing, controlled return, rest, and movement-specific safety cues as applicable. Explain inner/centre/outer hand positions only when the specific machine supports those grips; it is not a universal progression. Never tell users to alter a grip or machine setup without checking the equipment/instructor.
- Include clear start → action → slow-return demonstrations for machines, free weights, bodyweight, cardio, mobility, and Boxercise. Animations should teach rather than decorate; provide a still/low-motion alternative.
- Offer video-search links selectable by Beginner, Intermediate, or Experienced level. Label search results as unverified and not app-approved; never imply that a search result has been reviewed. Include the featured Dr. Josh, PT bodyweight video: https://www.youtube.com/watch?v=W_at1A4zlMY.

## 4. Guided sessions and progress

- Guide the user through warm-up, mobility, selected exercises, set logging, rest, and completion. Provide a usable rest timer, prescribed/recommended reps, rep/set completion, optional notes, form cues, and a clear way to pause or leave.
- Before machine use, remind users to check the selector pin, start comfortably, breathe continuously, hydrate as needed, and wipe equipment after use.
- Persist workout history, goals, chosen exercises, profile preferences, and plan settings privately per account. Include an interactive calendar, session history, weekly/monthly progress summaries, and encouraging streak/goal indicators without shaming missed sessions.
- Support deleting an individual workout, clearing workout history while retaining the plan, exporting the user's data, retrying failed sync, and deleting all saved progress. Explain the effect of destructive actions and confirm them.
- Show progression suggestions only for the original five gym machines, only after all three sets of ten are controlled with at least two reps in reserve for two consecutive gym sessions. Suggest only the smallest available increment, require user choice, and encourage an instructor check—especially for leg press. Never auto-increase weights or translate this rule into a home-weight prescription.

## 5. Safety and health boundaries

- State prominently that the app is a workout companion, not medical advice. Do not diagnose, promise outcomes, or calculate exercise prescriptions from age, weight, or health settings.
- Advise a clinician before starting when relevant health conditions or concerns apply; minors should involve a parent/guardian and clinician.
- Tell users to stop and seek help for chest pain/pressure, fainting/dizziness, unusual breathlessness, or racing/irregular heartbeat; direct severe symptoms to emergency services. Stop a movement for sharp/pinching pain, painful clicking, numbness, or tingling.
- Keep joints comfortable and naturally aligned; never encourage forcing, twisting, or locking a joint. Make form/safety guidance more prominent than performance advice.
- Treat user profile health data and workout notes as sensitive. Do not expose them on the community board or use them to grant access.

## 6. Community feedback and release history

- Provide a shared feedback workflow for permanent signed-in users: category (idea, bug, improvement, other), bounded title/body, paginated list, status filtering, and time-stamped submissions. Do not expose member email addresses; warn users not to include contact, health, or other sensitive information.
- Include statuses Open, Under review, Planned, Deployed, and Cancelled. Only the trusted app owner can change status or post an owner update. Enforce this in Supabase Row Level Security (RLS), not just in the UI. Guest accounts cannot read or submit community feedback.
- Display the current version visibly and make it clickable to open the full historical release list, including dates/times and concise feature notes. Keep the v1.0–v1.9 history accurate. Minor releases increment the decimal; major releases increment the integer. Derive the current version from the newest release-history entry.
- Store source instants as ISO 8601 UTC. Display all user-facing workout, feedback, calendar, and release-history dates/times in the browser's resolved IANA timezone; retain the UTC instant in machine-readable values. Explain which timezone is being used.
- Organize product requirements by capabilities, not release chronology. Use history only to check completeness; do not make formerly later-added capabilities a deferred phase.

## 7. Security, privacy, and backend

- Use Supabase Auth and per-user progress storage. The frontend may contain only the public publishable/anon key; never expose service-role/secret keys.
- Anonymous Supabase users use the authenticated Postgres role. Scope each user's progress to auth.uid() in RLS. Keep owner-only feedback updates protected by trusted app_metadata. Never authorize from user-editable user_metadata or front-end checks alone.
- Keep feedback access restricted to permanent users using the is_anonymous claim in RLS. Configure CAPTCHA/rate limits and a deliberate retention/cleanup policy for anonymous users in the Supabase project. Keep CAPTCHA provider secrets in Supabase Auth; only its public site key and provider name may be delivered to the browser through GitHub Actions Variables.
- Validate and sanitize persisted workout/profile data, bounds-check inputs and pagination, allowlist repository tables/columns/statuses, escape dynamic HTML, and prefer textContent. Treat community content and database responses as untrusted.
- Keep database reads/writes behind narrow repository/service modules. Make schema changes with reviewed additive migrations and database/RLS tests; never make static-site deployment apply migrations automatically.
- Provide clear sync/auth failures and avoid logging access tokens, health values, emails, feedback bodies, or full progress snapshots.

## 8. Architecture, performance, and quality

- Keep static delivery dependency-light with native ES modules. Use the existing project stack; do not add a framework, bundler, dependency, abstraction, or cache without a clear need and evidence.
- Separate responsibilities: `index.html`/`styles.css` for accessible shell and responsive design; `app.js` for app composition/navigation; `auth.js` for Supabase initialization; `src/data/` for immutable catalogs and release history; `src/lib/` for pure date/time, HTML, auth-session, and theme helpers; `src/services/` for validated Supabase repositories; `src/ui/` for reusable demonstrations. Extract feature modules when a cohesive boundary improves testability; avoid a monolithic controller and avoid scattering one workflow across thin modules.
- Keep catalog IDs stable/unique and data immutable. Use bounded caches for Intl formatters, event delegation, paginated reads, and targeted DOM updates. Profile before adding performance machinery.
- Include focused dependency-free Node tests for timezone boundaries, escaping, anonymous-session classification, theme persistence/OS behavior, catalog integrity, demo rendering, and repository input/query boundaries. Run syntax checks and tests in CI before Pages packaging.
- GitHub Pages must publish the complete `src/` module tree and generate config only from public Supabase Actions variables, including optional CAPTCHA provider/site-key values. Keep schema migrations separate from site deployment. Document local setup, architecture, security, testing, migrations, and release/version rules.

## 9. Historical completeness checklist—not a phased roadmap

Ensure the integrated launch scope above retains the full evolution of the product:
- v1.0: beginner gym routine, weekly schedule, animated demos, set logging, rest timer, progress, form, pacing, and safety.
- v1.1: private accounts, configured sign-in, and account-synced progress/history.
- v1.2: home/free-weight training, location choice, optional display name/age/weight/health settings, demos, and expanded safety.
- v1.3: separate Bodyweight and Boxercise plans/categories, shared owner-reviewed feedback/statuses, and release history/version rules.
- v1.4: featured Dr. Josh, PT bodyweight video.
- v1.5: visible/clickable version history with UTC source timestamps.
- v1.6: wrist/grip cues and equipment-specific inner/centre/outer hand placement guidance.
- v1.7: Beginner/Intermediate/Experienced video-search selection with unverified-result labeling.
- v1.8: email-free private guest sessions, selectable/system-aware color themes, modularized data/helpers/repositories, browser-timezone display, security/performance/development documentation, focused tests, and CI coverage.
- v1.9: hCaptcha and Cloudflare Turnstile challenges for Supabase anonymous sign-in, accurate CAPTCHA/provider/rate-limit errors, and public CAPTCHA site-key configuration that keeps provider secrets server-side.

Deliver the implemented app, not only a proposal. Report what is verified, what still requires Supabase/dashboard configuration, and whether a deployment actually succeeded.
```
