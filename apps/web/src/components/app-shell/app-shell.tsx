"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import { PreferenceControls } from "@/components/app-shell/preference-controls";
import { useLocale } from "@/components/providers/locale-provider";

interface AppShellProps extends React.PropsWithChildren {
  readonly eyebrow?: string;
  readonly heading?: string;
  readonly navigation?: React.ReactNode;
}

const navigationGroups = [
  {
    label: "Overview",
    items: [
      { href: "/app", icon: "◇", label: "Dashboard" },
      { href: "/app/catalogue", icon: "◈", label: "Catalogue" },
      { href: "/app/inventory", icon: "▤", label: "Inventory" },
      { href: "/app/pos", icon: "✦", label: "Point of Sale" },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/app/purchasing", icon: "↓", label: "Purchasing" },
      { href: "/app/suppliers", icon: "◌", label: "Suppliers" },
      { href: "/app/sales", icon: "◆", label: "Sales" },
      { href: "/app/orders", icon: "▣", label: "Orders" },
      { href: "/app/customers", icon: "◎", label: "Customers" },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/app/payments", icon: "●", label: "Payments" },
      { href: "/app/expenses", icon: "□", label: "Expenses" },
      { href: "/app/finance", icon: "△", label: "Finance" },
      { href: "/app/reports", icon: "◫", label: "Reports" },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/app/staff-permissions", icon: "♢", label: "Staff & Permissions" },
      { href: "/app/settings", icon: "⚙", label: "Settings" },
    ],
  },
] as const;

export function AppShell({ children, eyebrow, heading, navigation }: Readonly<AppShellProps>) {
  const { t } = useLocale();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const activeLabel = useMemo(() => {
    for (const group of navigationGroups) {
      const active = group.items.find((item) =>
        item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href),
      );
      if (active) return active.label;
    }

    return heading ?? "Workspace";
  }, [heading, pathname]);

  return (
    <div className="scentora-shell">
      <aside
        className={collapsed ? "scentora-sidebar scentora-sidebar-collapsed" : "scentora-sidebar"}
      >
        <div className="scentora-brand" aria-label={t("app.name")}>
          <span className="scentora-brand-emblem" aria-hidden="true">
            S
          </span>
          <span className="scentora-brand-copy">
            <strong>{t("app.name")}</strong>
            <small>Scentora by Zeus</small>
          </span>
        </div>

        <button
          className="scentora-collapse-button"
          onClick={() => setCollapsed((current) => !current)}
          type="button"
        >
          {collapsed ? "Expand" : "Collapse"}
        </button>

        <nav aria-label={t("navigation.label")} className="scentora-navigation">
          {navigation ?? <DefaultNavigation pathname={pathname} />}
        </nav>

        <div className="scentora-sidebar-profile">
          <span className="scentora-avatar">Z</span>
          <span>
            <strong>Zeus</strong>
            <small>Owner workspace</small>
          </span>
        </div>
      </aside>

      <div className="scentora-mobile-bar">
        <button onClick={() => setMobileOpen(true)} type="button">
          Menu
        </button>
        <strong>Scentora OS</strong>
        <span>{activeLabel}</span>
      </div>

      {mobileOpen ? (
        <div className="scentora-mobile-drawer" role="dialog" aria-modal="true">
          <div className="scentora-mobile-drawer-panel">
            <div className="scentora-mobile-drawer-header">
              <strong>Scentora OS</strong>
              <button onClick={() => setMobileOpen(false)} type="button">
                Close
              </button>
            </div>
            <nav className="scentora-navigation" aria-label="Mobile navigation">
              <DefaultNavigation onNavigate={() => setMobileOpen(false)} pathname={pathname} />
            </nav>
          </div>
        </div>
      ) : null}

      <div className="scentora-main-column">
        <header className="scentora-topbar">
          <div>
            <div className="scentora-breadcrumbs">
              <Link href="/app">Scentora OS</Link>
              <span>/</span>
              <span>{activeLabel}</span>
            </div>
            <p className="eyebrow">{eyebrow ?? "Operations workspace"}</p>
            <h1>{heading ?? activeLabel}</h1>
          </div>

          <div className="scentora-topbar-actions">
            <label className="scentora-global-search">
              <span className="sr-only">Global search</span>
              <input placeholder="Search fragrance, SKU, order, customer…" type="search" />
            </label>
            <button className="scentora-icon-button" type="button" aria-label="Notifications">
              ◌
            </button>
            <PreferenceControls />
          </div>
        </header>

        <main className="scentora-content">{children}</main>
      </div>
    </div>
  );
}

function DefaultNavigation({
  onNavigate,
  pathname,
}: Readonly<{
  onNavigate?: () => void;
  pathname: string;
}>) {
  return (
    <>
      {navigationGroups.map((group) => (
        <section className="scentora-nav-group" key={group.label}>
          <p>{group.label}</p>
          {group.items.map((item) => {
            const active =
              item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);

            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={active ? "is-active" : undefined}
                href={item.href}
                key={item.href}
                onClick={onNavigate}
                title={item.label}
              >
                <span aria-hidden="true">{item.icon}</span>
                <strong>{item.label}</strong>
              </Link>
            );
          })}
        </section>
      ))}
    </>
  );
}