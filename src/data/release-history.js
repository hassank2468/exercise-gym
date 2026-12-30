export const RELEASE_HISTORY = [
  { version: "1.10", recordedAt: "2026-12-30T16:09:48Z", title: "Top-bar plan access, user-level presets, and prominent safety guidance", changes: ["Moved the plan entry point to the persistent top bar for one-tap access from any screen.", "Added experience level (Beginner/Intermediate/Experienced) and training location (Gym/Home) selectors that pre-fill routine recommendations.", "Elevated health warnings into a sticky safety strip visible above the fold on every page.", "Refined exercise demonstration animations for clearer form cues and added new machine and free-weight apparatus to the catalog.", "All recommendation logic sanitizes inputs and applies the smallest progression increment only after 3×10 controlled with 2+ RIR on consecutive sessions."] },
  { version: "1.10", recordedAt: "2026-12-30T14:40:55Z", title: "Faster navigation and graphics", changes: ["Made authentication load without blocking the app shell.", "Updated only the active view when navigating to reduce DOM work.", "Paused exercise SVG animations outside the viewport and removed mobile backdrop blur for smoother rendering."] },
  { version: "1.9", recordedAt: "2026-12-26T21:33:51Z", title: "Guest sign-in CAPTCHA support", changes: ["Added hCaptcha and Cloudflare Turnstile challenges for Supabase anonymous sign-ins.", "Improved guest sign-in errors to distinguish missing CAPTCHA configuration, disabled anonymous sign-ins, and rate limits.", "Added safe public site-key deployment settings; CAPTCHA secrets remain in Supabase."] },
  { version: "1.8", recordedAt: "2026-12-26T21:09:12Z", title: "Guest access and personal themes", changes: ["Added email-free private guest sessions with clear account recovery warnings; community feedback remains limited to permanent accounts.", "Added Device, Light, Dark, Forest, Ocean, Lavender, Rose, and Sunset appearance choices.", "Organized the app into focused modules, added security/development guidance and focused checks, and localized displayed timestamps to the browser timezone."] },
  { version: "1.7", recordedAt: "2026-12-26T20:45:12Z", title: "Choose YouTube demo experience level", changes: ["Added Beginner, Intermediate, and Experienced selections for exercise video searches.", "Kept YouTube results clearly marked as unverified search results."] },
  { version: "1.6", recordedAt: "2026-12-26T20:42:48Z", title: "Clearer machine and weight form cues", changes: ["Added wrist alignment and safe grip-position guidance for machine and free-weight exercises.", "Clarified that inner, centre, and outer grip changes are equipment-specific, not a universal progression."] },
  { version: "1.5", recordedAt: "2026-12-26T20:40:02Z", title: "Version history at a glance", changes: ["Made the current version visible and clickable from the top bar.", "Added UTC timestamps to the complete version history."] },
  { version: "1.4", recordedAt: "2026-12-26T20:38:41Z", title: "A featured bodyweight video guide", changes: ["Added a direct link to Dr. Josh, PT's five-exercise, no-equipment video in the Bodyweight library."] },
  { version: "1.3", recordedAt: "2026-12-26T20:34:00Z", title: "More ways to train and share ideas", changes: ["Added dedicated bodyweight and low-impact, non-contact Boxercise plans.", "Separated Machines, Free weights, Bodyweight, and Boxercise in the exercise library.", "Added a shared signed-in feedback board with owner-only status changes and review updates.", "Added in-app version history and a release numbering guide."] },
  { version: "1.2", recordedAt: "2026-12-26T20:13:07Z", title: "Home workouts and personal safety", changes: ["Added a home strength plan and optional free-weight exercises.", "Added exercise demonstration searches, account display names, and optional age, weight, and health settings.", "Expanded safety guidance and made training location selectable."] },
  { version: "1.1", recordedAt: "2026-12-26T17:28:27Z", title: "Private accounts and progress", changes: ["Added sign-in and private, account-synced workout history.", "Added configured sign-in providers and safer account-data controls."] },
  { version: "1.0", recordedAt: "2026-12-26T17:09:05Z", title: "Initial release", changes: ["Introduced a beginner gym routine, weekly schedule, animated exercise demos, set logging, rest timer, and progress tracking.", "Added beginner-first form cues, pacing guidance, and safety reminders."] }
];

export const APP_VERSION = RELEASE_HISTORY[0].version;

function deepFreeze(value) {
if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
Object.values(value).forEach(deepFreeze);
return Object.freeze(value);
}

deepFreeze(RELEASE_HISTORY);
