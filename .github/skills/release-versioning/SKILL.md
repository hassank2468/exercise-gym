---
name: release-versioning
description: Use when preparing an Exercise App release, changing app version history, or updating deployment behavior.
---

# Release workflow

1. Add a newest-first entry to `src/data/release-history.js` with an ISO 8601 UTC `recordedAt` value and concise feature notes.
2. Keep `APP_VERSION` derived from the first history entry. Minor releases increment the decimal; major releases increment the integer.
3. Render user-facing dates/times through `src/lib/date-time.js`; preserve UTC values in `<time datetime>` and export data.
4. Run `npm run check` and `npm test`. Confirm the Pages artifact includes all runtime modules and config remains generated from public Supabase variables.
5. Do not describe a recorded code milestone as a deployment timestamp. Verify the Pages workflow and live URL before claiming deployment.
