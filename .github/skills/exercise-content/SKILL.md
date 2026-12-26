---
name: exercise-content
description: Use when adding or changing workout exercises, routines, form cues, demonstrations, video links, progression, or safety guidance in Exercise App.
---

# Exercise content workflow

1. Keep the primary journey beginner-first. A harder option must be optional and must not silently replace the user's current routine.
2. Keep content grounded in supplied or verifiable sources. Do not infer movements from an unavailable video transcript or invent machine settings.
3. Add stable unique IDs and complete metadata in `src/data/app-data.js`; update `src/ui/exercise-demos.js` when a new movement needs a visual.
4. Include setup, comfortable range, controlled return, breathing, and stop cues when relevant. Avoid diagnosis and personalized medical prescriptions.
5. Keep progression user-controlled. Do not increase load, frequency, or difficulty automatically.
6. Add/update a catalog and demo test, then run `npm run check` and `npm test`.
7. Update `src/data/release-history.js` and user-facing documentation when the change ships.
