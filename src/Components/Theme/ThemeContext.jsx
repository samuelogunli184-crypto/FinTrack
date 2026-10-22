import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { isThemePreference, persistThemePreference, readThemePreferences, resolveTheme, THEME_STORAGE_KEYS, updateScopedThemePreference } from "./themePreferences";

const ThemeContext = createContext(null);

function systemTheme() {
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function ThemeProvider({ children }) {
  const { pathname } = useLocation();
  const scope = pathname.startsWith("/admin") ? "admin" : "client";
  const [preferences, setPreferences] = useState(() => readThemePreferences());
  const preference = preferences[scope];
  const [system, setSystem] = useState(systemTheme);
  const theme = resolveTheme(preference, system);
  const setTheme = useCallback(next => {
    setPreferences(current => updateScopedThemePreference(current, scope, next));
  }, [scope]);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!media) return undefined;
    const sync = event => setSystem(event.matches ? "light" : "dark");
    if (media.addEventListener) media.addEventListener("change", sync);
    else media.addListener?.(sync);
    return () => {
      if (media.removeEventListener) media.removeEventListener("change", sync);
      else media.removeListener?.(sync);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themePreference = preference;
    document.documentElement.dataset.themeScope = scope;
    document.documentElement.style.colorScheme = theme;
    persistThemePreference(scope, preference);
  }, [preference, scope, theme]);

  useEffect(() => {
    const syncPreference = event => {
      if (!isThemePreference(event.newValue)) return;
      const changedScope = Object.keys(THEME_STORAGE_KEYS).find(key => THEME_STORAGE_KEYS[key] === event.key);
      if (changedScope) setPreferences(current => ({ ...current, [changedScope]: event.newValue }));
    };
    window.addEventListener("storage", syncPreference);
    return () => window.removeEventListener("storage", syncPreference);
  }, []);

  const value = useMemo(() => ({ preference, theme, setTheme, scope }), [preference, scope, theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider.");
  return context;
}
