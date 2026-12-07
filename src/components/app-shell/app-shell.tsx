"use client";

import { PreferenceControls } from "@/components/app-shell/preference-controls";
import { useLocale } from "@/components/providers/locale-provider";

interface AppShellProps extends React.PropsWithChildren {
  readonly eyebrow?: string;
  readonly heading?: string;
  readonly navigation?: React.ReactNode;
}

export function AppShell({ children, eyebrow, heading, navigation }: Readonly<AppShellProps>) {
  const { t } = useLocale();

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="brand-mark" aria-label={t("app.name")}>
          <span className="brand-emblem" aria-hidden="true">
            S
          </span>
          <span>
            <strong>{t("app.name")}</strong>
            <small>{t("app.description")}</small>
          </span>
        </div>

        <nav aria-label={t("navigation.label")} className="app-navigation">
          {navigation ?? (
            <>
              <a aria-current="page" href="#foundation">
                <span aria-hidden="true">◇</span>
                {t("navigation.foundation")}
              </a>
              <a href="#status">
                <span aria-hidden="true">○</span>
                {t("navigation.status")}
              </a>
            </>
          )}
        </nav>
      </aside>

      <div className="app-main-column">
        <header className="app-topbar">
          <div>
            <p className="eyebrow">{eyebrow ?? t("app.name")}</p>
            <h1>{heading ?? t("app.status")}</h1>
          </div>
          <PreferenceControls />
        </header>
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
