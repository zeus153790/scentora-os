"use client";

import { useLocale } from "@/components/providers/locale-provider";

const foundationItems = [
  ["foundation.auth", "foundation.authBody"],
  ["foundation.database", "foundation.databaseBody"],
  ["foundation.locale", "foundation.localeBody"],
  ["foundation.theme", "foundation.themeBody"],
] as const;

export function FoundationStatus() {
  const { t } = useLocale();

  return (
    <section aria-labelledby="foundation-heading" className="foundation-panel" id="foundation">
      <div className="foundation-intro">
        <span className="status-pill">{t("navigation.foundation")}</span>
        <h2 id="foundation-heading">{t("foundation.heading")}</h2>
        <p>{t("foundation.notOperational")}</p>
      </div>

      <div className="foundation-grid" id="status">
        {foundationItems.map(([heading, body]) => (
          <article className="foundation-card" key={heading}>
            <h3>{t(heading)}</h3>
            <p>{t(body)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
