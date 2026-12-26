import assert from "node:assert/strict";
import test from "node:test";
import { applyTheme, getThemePreference, normalizeThemePreference, resolveTheme, saveThemePreference, THEME_OPTIONS } from "../src/lib/theme.js";

test("supports the advertised palettes and resolves device preferences", () => {
  assert.deepEqual(THEME_OPTIONS.map(({ value }) => value), ["device", "light", "dark", "forest", "ocean", "lavender", "rose", "sunset"]);
  assert.equal(resolveTheme("device", true), "dark");
  assert.equal(resolveTheme("device", false), "light");
  assert.equal(resolveTheme("ocean", true), "ocean");
  assert.equal(normalizeThemePreference("not-a-theme"), "device");
});

test("applies a validated palette and persists the user's preference", () => {
  const root = { dataset: {}, style: {} };
  assert.equal(applyTheme(root, "dark", false), "dark");
  assert.equal(root.dataset.theme, "dark");
  assert.equal(root.style.colorScheme, "dark");
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value)
  };
  assert.equal(saveThemePreference(storage, "lavender"), true);
  assert.equal(getThemePreference(storage), "lavender");
  assert.equal(saveThemePreference(storage, "invalid"), true);
  assert.equal(getThemePreference(storage), "device");
});

test("falls back safely when browser storage is unavailable", () => {
  const blockedStorage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); }
  };
  assert.equal(getThemePreference(blockedStorage), "device");
  assert.equal(saveThemePreference(blockedStorage, "rose"), false);
});
