"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";

import {
  isThemePreference,
  resolveThemePreference,
  type ThemePreference,
} from "@/components/providers/theme";

export { themePreferences, type ThemePreference } from "@/components/providers/theme";

const themeStorageKey = "scentora.theme";
const themeChangeEvent = "scentora:theme-change";

interface ThemeContextValue {
  readonly preference: ThemePreference;
  readonly setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: Readonly<React.PropsWithChildren>) {
  const preference = useSyncExternalStore(
    subscribeToThemePreference,
    readThemePreference,
    getServerThemePreference,
  );

  useEffect(() => {
    applyThemePreference(preference);

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = () => {
      if (preference === "system") {
        applyThemePreference("system");
      }
    };

    mediaQuery.addEventListener("change", updateSystemTheme);

    return () => mediaQuery.removeEventListener("change", updateSystemTheme);
  }, [preference]);

  const setPreference = useCallback((nextPreference: ThemePreference) => {
    window.localStorage.setItem(themeStorageKey, nextPreference);
    window.dispatchEvent(new Event(themeChangeEvent));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, setPreference }),
    [preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function ThemeBootstrapScript() {
  const script = `(() => {
    try {
      const stored = localStorage.getItem("${themeStorageKey}");
      const preference = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
      const resolved = preference === "system"
        ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
        : preference;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
    } catch {}
  })();`;

  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }

  return context;
}

function applyThemePreference(preference: ThemePreference): void {
  const resolvedTheme = resolveThemePreference(
    preference,
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.style.colorScheme = resolvedTheme;
}

function subscribeToThemePreference(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(themeChangeEvent, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(themeChangeEvent, onStoreChange);
  };
}

function readThemePreference(): ThemePreference {
  const storedPreference = window.localStorage.getItem(themeStorageKey);

  return isThemePreference(storedPreference) ? storedPreference : "system";
}

function getServerThemePreference(): ThemePreference {
  return "system";
}
