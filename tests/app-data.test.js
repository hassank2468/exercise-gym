import assert from "node:assert/strict";
import test from "node:test";
import { APP_VERSION, RELEASE_HISTORY } from "../src/data/release-history.js";
import { LIBRARY_CATALOG } from "../src/data/app-data.js";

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
