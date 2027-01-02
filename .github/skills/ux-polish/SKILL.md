# UX polish workflow

Use when a member reports that a section is confusing, unpolished, inconsistent with the rest of the app, or hard to navigate.

1. Read the feedback board first: pull open items for the reported area so the fix addresses the actual complaint, not a guess.
2. Verify the pain in code before changing markup — reproduce which render path produces the section and confirm the reported symptom there.
3. Align with the established design language: same card, eyebrow, button and copy conventions as neighbouring sections. Do not introduce one-off styles when an existing pattern fits.
4. Prefer progressive disclosure for busy surfaces: `<details class="card admin-section admin-details">` sections, pickers with clear defaults, and one action per panel. Keep every control reachable by keyboard and labelled.
5. Ship new or changed layouts behind a feature flag (see the feature-flags skill) so the previous view can be re-enabled without a rollback, and verify the old path still renders when the flag is off.
6. Re-check the compiled output after edits: run `npm run qa` and `npm test`, confirm no truncation or duplicated CSS at the file tail, and confirm motion still honours `prefers-reduced-motion`.
7. Add a newest-first entry to the release history describing the UX change in member-facing language.