export const THEME_STORAGE_KEYS = { client: "fintrack-theme", admin: "fintrack-admin-theme" };

export const isThemePreference = value => ["light", "dark", "auto"].includes(value);

export function readThemePreferences(storage) {
  try {
    const store = storage || globalThis.localStorage;
    const savedClient = store.getItem(THEME_STORAGE_KEYS.client);
    const client = isThemePreference(savedClient) ? savedClient : "dark";
    const savedAdmin = store.getItem(THEME_STORAGE_KEYS.admin);
    return {
      client,
      // Existing users shared one preference, so preserve it as the admin default too.
      admin: isThemePreference(savedAdmin) ? savedAdmin : client,
    };
  } catch {
    return { client: "dark", admin: "dark" };
  }
}

export function updateScopedThemePreference(current, scope, next) {
  const value = typeof next === "function" ? next(current[scope]) : next;
  return { ...current, [scope]: isThemePreference(value) ? value : "dark" };
}

export function persistThemePreference(scope, preference, storage) {
  try {
    (storage || globalThis.localStorage).setItem(THEME_STORAGE_KEYS[scope], preference);
  } catch {
    // Theme selection remains active for the current page if storage is unavailable.
  }
}

export function resolveTheme(preference, system) {
  return preference === "auto" ? system : preference;
}
