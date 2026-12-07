"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";

import { messages, type MessageKey, type SupportedLocale } from "@/i18n/messages";

const localeStorageKey = "scentora.locale";
const localeChangeEvent = "scentora:locale-change";

interface LocaleContextValue {
  readonly locale: SupportedLocale;
  readonly setLocale: (locale: SupportedLocale) => void;
  readonly t: (key: MessageKey) => string;
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

export function LocaleProvider({ children }: Readonly<React.PropsWithChildren>) {
  const locale = useSyncExternalStore(
    subscribeToLocalePreference,
    readLocalePreference,
    getServerLocalePreference,
  );

  const setLocale = useCallback((nextLocale: SupportedLocale) => {
    window.localStorage.setItem(localeStorageKey, nextLocale);
    window.dispatchEvent(new Event(localeChangeEvent));
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key) => messages[locale][key],
    }),
    [locale, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);

  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider");
  }

  return context;
}

function subscribeToLocalePreference(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(localeChangeEvent, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(localeChangeEvent, onStoreChange);
  };
}

function readLocalePreference(): SupportedLocale {
  const storedLocale = window.localStorage.getItem(localeStorageKey);

  return storedLocale === "my" ? "my" : "en";
}

function getServerLocalePreference(): SupportedLocale {
  return "en";
}
