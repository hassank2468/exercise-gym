import assert from "node:assert/strict";
import test from "node:test";
import { APP_VERSION, RELEASE_HISTORY } from "../src/data/release-history.js";
import { LIBRARY_CATALOG, exerciseWeightKg, exerciseMetrics } from "../src/data/app-data.js";

test("keeps the app version derived from the newest valid UTC release", () => {
  assert.equal(APP_VERSION, RELEASE_HISTORY[0].version);
  assert.match(APP_VERSION, /^\d+\.\d+$/);
  for (const release of RELEASE_HISTORY) {
    assert.ok(Number.isFinite(Date.parse(release.recordedAt)));
    assert.ok(release.recordedAt.endsWith("Z"));
  }
});

test("keeps catalog IDs unique and content immutable at runtime", () => {
  const ids = LIBRARY_CATALOG.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Object.isFrozen(LIBRARY_CATALOG));
  assert.ok(Object.isFrozen(LIBRARY_CATALOG[0].cues));
});

test("extracts exercise weight only from documented loads and stays null otherwise", () => {
  assert.equal(exerciseWeightKg({ weightKg: 11 }), 11);
  assert.equal(exerciseWeightKg({ load: "9 kg + half-step add-on" }), 9);
  assert.equal(exerciseWeightKg({ load: "3rd weight down (confirm with instructor)" }), null);
  assert.equal(exerciseWeightKg({}), null);
  assert.equal(exerciseWeightKg(null), null);
});

test("falls back to documented defaults for sets and reps metrics", () => {
  assert.deepEqual(exerciseMetrics({ setCount: 3, repLabel: "10 reps", weightKg: 9 }), { sets: 3, reps: 10, weightKg: 9 });
  assert.deepEqual(exerciseMetrics({}), { sets: 3, reps: 10, weightKg: null });
  assert.equal(exerciseMetrics(null), null);
});
