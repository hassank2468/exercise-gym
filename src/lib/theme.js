export const THEME_OPTIONS = Object.freeze([
  Object.freeze({ value: "device", label: "Use device setting" }),
  Object.freeze({ value: "light", label: "Light" }),
  Object.freeze({ value: "dark", label: "Dark" }),
  Object.freeze({ value: "forest", label: "Forest" }),
  Object.freeze({ value: "ocean", label: "Ocean" }),
  Object.freeze({ value: "lavender", label: "Lavender" }),
  Object.freeze({ value: "rose", label: "Rose" }),
  Object.freeze({ value: "sunset", label: "Sunset" })
]);

const THEME_STORAGE_KEY = "exercise-app-theme";
const THEME_VALUES = new Set(THEME_OPTIONS.map(({ value }) => value));

export function normalizeThemePreference(preference) {
  return THEME_VALUES.has(preference) ? preference : "device";
}

export function getThemePreference(storage) {
  try {
    return normalizeThemePreference(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "device";
  }
}

export function saveThemePreference(storage, preference) {
  try {
    storage.setItem(THEME_STORAGE_KEY, normalizeThemePreference(preference));
    return true;
  } catch {
    return false;
  }
}

export function resolveTheme(preference, prefersDark) {
  const normalized = normalizeThemePreference(preference);
  return normalized === "device" ? (prefersDark ? "dark" : "light") : normalized;
}

export function applyTheme(root, preference, prefersDark) {
  if (!root || !root.dataset || !root.style) {
    throw new TypeError("A document element is required to apply an app theme.");
  }
  const resolved = resolveTheme(preference, prefersDark);
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved === "dark" ? "dark" : "light";
  return resolved;
}
