import assert from "node:assert/strict";
import test from "node:test";
import {
  readThemePreferences,
  persistThemePreference,
  resolveTheme,
  THEME_STORAGE_KEYS,
  updateScopedThemePreference,
} from "./themePreferences.js";

function makeStorage(values = {}) {
  const data = new Map(Object.entries(values));
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test("keeps legacy client preference and migrates it as the initial admin preference", () => {
  const preferences = readThemePreferences(makeStorage({ [THEME_STORAGE_KEYS.client]: "light" }));
  assert.deepEqual(preferences, { client: "light", admin: "light" });
});

test("keeps explicit client and admin preferences independent in all four combinations", () => {
  for (const client of ["light", "dark"]) {
    for (const admin of ["light", "dark"]) {
      let preferences = { client: "dark", admin: "dark" };
      preferences = updateScopedThemePreference(preferences, "client", client);
      preferences = updateScopedThemePreference(preferences, "admin", admin);
      assert.equal(preferences.client, client);
      assert.equal(preferences.admin, admin);
      assert.equal(resolveTheme(preferences.client, "dark"), client);
      assert.equal(resolveTheme(preferences.admin, "dark"), admin);
    }
  }
});

test("changing one dashboard preference leaves the other preference unchanged", () => {
  const initial = { client: "light", admin: "dark" };
  assert.deepEqual(updateScopedThemePreference(initial, "client", "dark"), { client: "dark", admin: "dark" });
  assert.deepEqual(updateScopedThemePreference(initial, "admin", "light"), { client: "light", admin: "light" });
});

test("client and admin preferences persist independently across a reload", () => {
  for (const client of ["light", "dark"]) {
    for (const admin of ["light", "dark"]) {
      const storage = makeStorage();
      persistThemePreference("client", client, storage);
      persistThemePreference("admin", admin, storage);
      assert.deepEqual(readThemePreferences(storage), { client, admin });
    }
  }
});

test("auto preference resolves against the system theme", () => {
  assert.equal(resolveTheme("auto", "light"), "light");
  assert.equal(resolveTheme("auto", "dark"), "dark");
});
