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

interface NavigationItem {
  readonly href: string;
  readonly icon: string;
  readonly label: string;
  readonly shortLabel?: string;
}

interface NavigationGroup {
  readonly label: string;
  readonly items: readonly NavigationItem[];
}

const navigationGroups = [
  {
    label: "Overview",
    items: [
      { href: "/app", icon: "⌁", label: "Dashboard", shortLabel: "Home" },
      { href: "/app/catalogue", icon: "◈", label: "Catalogue" },
      { href: "/app/inventory", icon: "▤", label: "Inventory" },
      { href: "/app/pos", icon: "✦", label: "Point of Sale", shortLabel: "POS" },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/app/purchasing", icon: "↧", label: "Purchasing" },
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
] as const satisfies readonly NavigationGroup[];

const bottomNavigation = [
  { href: "/app", icon: "⌁", label: "Overview" },
  { href: "/app/catalogue", icon: "◈", label: "Catalogue" },
  { href: "/app/pos", icon: "✦", label: "POS" },
  { href: "/app/orders", icon: "▣", label: "Orders" },
] as const satisfies readonly NavigationItem[];

export function AppShell({ children, eyebrow, heading, navigation }: Readonly<AppShellProps>) {
  const { t } = useLocale();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const activeItem = useMemo(() => findActiveNavigationItem(pathname), [pathname]);
  const activeLabel = activeItem?.label ?? heading ?? "Workspace";

  return (
    <div className="scentora-shell">
      <aside
        className={collapsed ? "scentora-sidebar scentora-sidebar-collapsed" : "scentora-sidebar"}
        aria-label="Primary sidebar"
      >
        <div className="scentora-sidebar-top">
          <Link className="scentora-wordmark" href="/app" aria-label={t("app.name")}>
            <span className="scentora-wordmark-main">SCENTORA</span>
            <span className="scentora-wordmark-sub">OS</span>
          </Link>

          <button
            className="scentora-collapse-button"
            onClick={() => setCollapsed((current) => !current)}
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand" : "Collapse"}
          >
            <span aria-hidden="true">{collapsed ? "›" : "‹"}</span>
          </button>
        </div>

        <nav aria-label={t("navigation.label")} className="scentora-navigation">
          {navigation ?? <DefaultNavigation pathname={pathname} />}
        </nav>

        <div className="scentora-sidebar-footer">
          <div className="scentora-mini-status">
            <span aria-hidden="true" />
            <div>
              <strong>Protected workspace</strong>
              <small>Server-side access remains authoritative</small>
            </div>
          </div>

          <button className="scentora-sidebar-profile" type="button">
            <span className="scentora-avatar" aria-hidden="true">
              Z
            </span>
            <span>
              <strong>Zeus</strong>
              <small>Owner workspace</small>
            </span>
          </button>
        </div>
      </aside>

      <div className="scentora-mobile-topbar">
        <button
          className="scentora-mobile-menu-button"
          onClick={() => setMobileOpen(true)}
          type="button"
          aria-label="Open navigation menu"
        >
          <span aria-hidden="true">☰</span>
        </button>

        <Link className="scentora-mobile-brand" href="/app">
          SCENTORA <span>OS</span>
        </Link>

        <button
          className="scentora-icon-button"
          type="button"
          aria-label="Notifications"
          onClick={() => setNotificationsOpen((current) => !current)}
        >
          ◌
          <span className="scentora-unread-dot" aria-hidden="true" />
        </button>
      </div>

      {mobileOpen ? (
        <div
          className="scentora-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <button
            className="scentora-mobile-scrim"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <div className="scentora-mobile-drawer-panel">
            <div className="scentora-mobile-drawer-header">
              <Link className="scentora-wordmark" href="/app" onClick={() => setMobileOpen(false)}>
                <span className="scentora-wordmark-main">SCENTORA</span>
                <span className="scentora-wordmark-sub">OS</span>
              </Link>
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
          <div className="scentora-title-block">
            <div className="scentora-breadcrumbs" aria-label="Breadcrumb">
              <Link href="/app">Scentora OS</Link>
              <span aria-hidden="true">/</span>
              <span>{activeLabel}</span>
            </div>

            <p className="eyebrow">{eyebrow ?? "Operations workspace"}</p>
            <h1>{heading ?? activeLabel}</h1>
          </div>

          <div className="scentora-topbar-actions">
            <label className="scentora-global-search">
              <span aria-hidden="true">⌕</span>
              <span className="sr-only">Global search</span>
              <input placeholder="Search fragrance, SKU, order, customer…" type="search" />
            </label>

            <div className="scentora-popover-anchor">
              <button
                className="scentora-icon-button"
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((current) => !current);
                  setProfileOpen(false);
                }}
              >
                ◌
                <span className="scentora-unread-dot" aria-hidden="true" />
              </button>

              {notificationsOpen ? (
                <div className="scentora-popover scentora-notification-panel">
                  <div className="scentora-popover-heading">
                    <strong>Notifications</strong>
                    <small>Preview alerts</small>
                  </div>

                  <div className="scentora-notification-list">
                    <article>
                      <span className="status-badge status-badge-warning">Low stock</span>
                      <strong>2 ml atomizer bottle is below threshold</strong>
                      <small>Demo alert · no stock movement created</small>
                    </article>
                    <article>
                      <span className="status-badge status-badge-info">Payment</span>
                      <strong>Bank transfer evidence needs verification</strong>
                      <small>Evidence is not proof until verified</small>
                    </article>
                    <article>
                      <span className="status-badge status-badge-neutral">System</span>
                      <strong>Catalogue remains backend-protected</strong>
                      <small>Server actions and RBAC stay authoritative</small>
                    </article>
                  </div>
                </div>
              ) : null}
            </div>

            <PreferenceControls />

            <div className="scentora-popover-anchor">
              <button
                className="scentora-profile-button"
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => {
                  setProfileOpen((current) => !current);
                  setNotificationsOpen(false);
                }}
              >
                <span className="scentora-avatar" aria-hidden="true">
                  Z
                </span>
                <span>
                  <strong>Zeus</strong>
                  <small>Owner</small>
                </span>
              </button>

              {profileOpen ? (
                <div className="scentora-popover scentora-profile-panel">
                  <div className="scentora-popover-heading">
                    <strong>Zeus</strong>
                    <small>Scentora by Zeus</small>
                  </div>

                  <Link href="/app/settings">Business settings</Link>
                  <Link href="/app/staff-permissions">Staff & permissions</Link>
                  <Link href="/app/reports">Reports</Link>
                  <button type="button">Sign out preview</button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="scentora-content">{children}</main>
      </div>

      <nav className="scentora-bottom-nav" aria-label="Mobile quick navigation">
        {bottomNavigation.map((item) => {
          const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);

          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={item.href === "/app/pos" ? "scentora-bottom-pos" : undefined}
              href={item.href}
              key={item.href}
            >
              <span aria-hidden="true">{item.icon}</span>
              <strong>{item.label}</strong>
            </Link>
          );
        })}

        <button type="button" onClick={() => setMobileOpen(true)}>
          <span aria-hidden="true">⋯</span>
          <strong>More</strong>
        </button>
      </nav>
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

function findActiveNavigationItem(pathname: string): NavigationItem | undefined {
  for (const group of navigationGroups) {
    const active = group.items.find((item) =>
      item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href),
    );

    if (active) return active;
  }

  return undefined;
}
