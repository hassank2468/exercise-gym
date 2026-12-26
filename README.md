# Form — beginner gym companion

A calm, responsive gym planner and workout tracker for people getting started. It includes a weekly schedule, clear animated posture illustrations, 12 optional machine and free-weight movements popular in many UK gyms, exercise setup/form cues, set logging, a rest timer, saved workout history, and cautious progression guidance. The five-exercise starter routine stays unchanged unless you add optional movements.

## Live app

[Open Form](https://hassank2468.github.io/exercise-gym/)

The app branch deploys automatically through GitHub Actions.

Use **Choose exercises** on the overview, weekly plan, or pre-workout check-in to add or remove optional movements individually without leaving the current screen. The Exercise Library remains available when you want to browse animated demos and full setup cues.

Exercise demos call out a movement-specific joint check and show the start, action, and slow return. Keep elbows, knees, shoulders, and hips comfortable and naturally aligned; never pull or force a joint into position.

## Run locally

This is a dependency-free static app. From the repository directory, start any local static file server, for example:

```powershell
py -m http.server 4173
```

Then open `http://localhost:4173`. You can also open `index.html` directly in a modern browser.

Workout history and preferences are stored in that browser's local storage; they stay on the device and are not sent to a server. Fonts are loaded from Google Fonts when an internet connection is available, with system serif and sans-serif fallbacks.
