"use client";

import { useState } from "react";

interface ModuleWorkspaceProps {
  readonly title: string;
  readonly description: string;
  readonly moduleKey?: string;
}

const dateFilters = [
  "Today",
  "Yesterday",
  "Last 7 days",
  "Last 30 days",
  "This month",
  "Previous month",
] as const;

const kpis = [
  {
    label: "Total Revenue",
    value: "MMK 12,450,000",
    trend: "+8.2%",
    up: true,
    note: "vs previous period",
  },
  {
    label: "Gross Profit",
    value: "MMK 5,200,000",
    trend: "+4.1%",
    up: true,
    note: "demo calculation",
  },
  {
    label: "Total Orders",
    value: "1,180",
    trend: "+3.6%",
    up: true,
    note: "across all channels",
  },
  {
    label: "Avg Order Value",
    value: "MMK 10,550",
    trend: "-1.2%",
    up: false,
    note: "vs previous period",
  },
] as const;

const chartBars = [42, 55, 48, 63, 58, 71, 66, 80, 74, 88, 82, 95] as const;

const inventoryAlerts = [
  { name: "Amber Oak", size: "2 ml decant", left: "5 left", level: "danger" },
  { name: "Citrus Noir", size: "5 ml decant", left: "8 left", level: "warning" },
  { name: "Majestic Oud", size: "10 ml decant", left: "3 left", level: "danger" },
  { name: "Velvet Rose", size: "30 ml retail", left: "6 left", level: "warning" },
] as const;

const recentOrders = [
  { id: "#11234", customer: "Aung K.", total: "MMK 48,000", status: "Shipped", level: "info" },
  { id: "#11233", customer: "Su Myat", total: "MMK 22,500", status: "Processing", level: "warning" },
  { id: "#11232", customer: "Kyaw Z.", total: "MMK 96,000", status: "Delivered", level: "success" },
  { id: "#11231", customer: "Nilar W.", total: "MMK 15,000", status: "Pending", level: "neutral" },
] as const;

export function ModuleWorkspace({ title, description }: Readonly<ModuleWorkspaceProps>) {
  const [activeFilter, setActiveFilter] = useState<string>("Last 7 days");

  return (
    <div className="erp-workspace">
      <header className="erp-hero">
        <div>
          <span className="status-badge status-badge-gold">Demo workspace</span>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>

        <div className="erp-hero-actions">
          <button className="button button-secondary" type="button">
            Export
          </button>
          <button className="button button-primary" type="button">
            New record
          </button>
        </div>
      </header>

      <div className="erp-notice erp-notice-warning">
        <strong>Preview data · Not financial records</strong>
        <p>
          Figures on this page are demo values for layout review only. They are never a substitute
          for verified business or financial records.
        </p>
      </div>

      <div className="erp-toolbar">
        <div className="erp-tabs" role="tablist" aria-label="Date range">
          {dateFilters.map((filter) => (
            <button
              key={filter}
              type="button"
              aria-current={activeFilter === filter ? "true" : undefined}
              onClick={() => setActiveFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>

        <button className="button button-secondary button-sm" type="button">
          Custom range
        </button>
      </div>

      <div className="kpi-grid">
        {kpis.map((kpi) => (
          <article className="kpi-card" key={kpi.label}>
            <div className="kpi-card-head">
              <span>{kpi.label}</span>
              <span className="demo-tag">Demo</span>
            </div>

            <strong>{kpi.value}</strong>

            <div className="kpi-card-foot">
              <span className={kpi.up ? "kpi-trend-up" : "kpi-trend-down"}>
                {kpi.up ? "▲" : "▼"} {kpi.trend}
              </span>
              <span>{kpi.note}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="erp-two-column">
        <section className="panel panel-large">
          <div className="panel-header">
            <div>
              <h3>Revenue performance</h3>
              <p>MMK · {activeFilter.toLowerCase()} · demo trend</p>
            </div>
            <span className="status-badge status-badge-gold">Demo</span>
          </div>

          <div className="demo-chart" role="img" aria-label="Demo revenue trend chart">
            {chartBars.map((height, index) => (
              <span key={`${height}-${index}`} style={{ height: `${height}%` }} />
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h3>Inventory alerts</h3>
            <span className="status-badge status-badge-neutral">{inventoryAlerts.length}</span>
          </div>

          <div className="data-list">
            {inventoryAlerts.map((item) => (
              <div className="data-row" key={`${item.name}-${item.size}`}>
                <div>
                  <h4>{item.name}</h4>
                  <p>{item.size}</p>
                </div>

                <div className="data-row-side">
                  <span className={`status-badge status-badge-${item.level}`}>Low stock</span>
                  <strong>{item.left}</strong>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Recent orders</h3>
            <p>Latest activity · demo records</p>
          </div>

          <label className="table-search">
            <span aria-hidden="true">⌕</span>
            <span className="sr-only">Search orders</span>
            <input placeholder="Search orders…" type="search" />
          </label>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th className="num">Total</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {recentOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <span className="record-id">{order.id}</span>
                  </td>
                  <td>{order.customer}</td>
                  <td className="num">{order.total}</td>
                  <td>
                    <span className={`status-badge status-badge-${order.level}`}>
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default ModuleWorkspace;
