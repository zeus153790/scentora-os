"use client";

import { useLocale } from "@/components/providers/locale-provider";
import { themePreferences, type ThemePreference } from "@/components/providers/theme";
import { useTheme } from "@/components/providers/theme-provider";
import { supportedLocales, type SupportedLocale } from "@/i18n/messages";

export function PreferenceControls() {
  const { locale, setLocale, t } = useLocale();
  const { preference, setPreference } = useTheme();

  return (
    <div className="flex flex-wrap items-center gap-3" aria-label={t("app.status")}>
      <label className="preference-control">
        <span>{t("preferences.language")}</span>
        <select
          aria-label={t("preferences.language")}
          onChange={(event) => setLocale(event.target.value as SupportedLocale)}
          value={locale}
        >
          {supportedLocales.map((supportedLocale) => (
            <option key={supportedLocale} value={supportedLocale}>
              {supportedLocale === "en" ? "English" : "မြန်မာ"}
            </option>
          ))}
        </select>
      </label>

      <label className="preference-control">
        <span>{t("preferences.theme")}</span>
        <select
          aria-label={t("preferences.theme")}
          onChange={(event) => setPreference(event.target.value as ThemePreference)}
          value={preference}
        >
          {themePreferences.map((themePreference) => (
            <option key={themePreference} value={themePreference}>
              {t(`theme.${themePreference}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
