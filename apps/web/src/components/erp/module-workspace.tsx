"use client";

import { useMemo, useState } from "react";

import type { ModulePageDefinition, StatusTone } from "@/lib/demo/operations-data";

interface ModuleWorkspaceProps {
  readonly page: ModulePageDefinition;
}

const chartBars = [42, 55, 48, 63, 58, 71, 66, 80, 74, 88, 82, 95] as const;

function trendClass(tone: StatusTone | undefined): string {
  if (tone === "success") return "kpi-trend-up";
  if (tone === "danger") return "kpi-trend-down";
  return "kpi-trend-neutral";
}

export function ModuleWorkspace({ page }: Readonly<ModuleWorkspaceProps>) {
  const [activeTab, setActiveTab] = useState<string>(page.tabs[0] ?? "Overview");
  const [query, setQuery] = useState("");

  const records = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (normalized.length === 0) return page.records;

    return page.records.filter((record) =>
      [record.id, record.title, record.subtitle, record.status, ...record.metadata]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [page.records, query]);

  return (
    <div className="erp-workspace">
      <header className="erp-hero">
        <div>
          <span className="status-badge status-badge-gold">{page.eyebrow}</span>
          <h2>{page.title}</h2>
          <p>{page.description}</p>
        </div>

        <div className="erp-hero-actions">
          <button className="button button-secondary" type="button">
            {page.secondaryAction}
          </button>
          <button className="button button-primary" type="button">
            {page.primaryAction}
          </button>
        </div>
      </header>

      <div className="erp-notice erp-notice-warning">
        <strong>Preview data · Not business records</strong>
        <p>{page.notice}</p>
      </div>

      {page.tabs.length > 0 ? (
        <div className="erp-toolbar">
          <div className="erp-tabs" role="tablist" aria-label={`${page.title} sections`}>
            {page.tabs.map((tab) => (
              <button
                aria-current={activeTab === tab ? "true" : undefined}
                key={tab}
                onClick={() => setActiveTab(tab)}
                role="tab"
                type="button"
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="kpi-grid">
        {page.metrics.map((metric) => (
          <article className="kpi-card" key={metric.label}>
            <div className="kpi-card-head">
              <span>{metric.label}</span>
              <span className="demo-tag">Demo</span>
            </div>

            <strong>{metric.value}</strong>

            <div className="kpi-card-foot">
              {metric.trend ? <span className={trendClass(metric.tone)}>{metric.trend}</span> : null}
              <span>{metric.helper}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="erp-two-column">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>{page.key === "dashboard" ? "Revenue performance" : "Records"}</h3>
              <p>
                {activeTab} · demo {page.key === "dashboard" ? "trend" : "records"}
              </p>
            </div>

            <label className="table-search">
              <span aria-hidden="true">⌕</span>
              <span className="sr-only">Search records</span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search records…"
                type="search"
                value={query}
              />
            </label>
          </div>

          {page.key === "dashboard" ? (
            <div className="demo-chart" role="img" aria-label="Demo revenue trend chart">
              {chartBars.map((height, index) => (
                <span key={`${height}-${index}`} style={{ height: `${height}%` }} />
              ))}
            </div>
          ) : null}

          {records.length > 0 ? (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Record</th>
                    <th>Details</th>
                    <th className="num">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <span className="record-id">{record.id}</span>
                      </td>
                      <td>
                        <strong className="cell-title">{record.title}</strong>
                        <small className="cell-subtitle">{record.subtitle}</small>
                      </td>
                      <td>
                        <div className="meta-chips">
                          {record.metadata.map((item) => (
                            <span key={item}>{item}</span>
                          ))}
                        </div>
                      </td>
                      <td className="num">{record.amount ?? "—"}</td>
                      <td>
                        <span className={`status-badge status-badge-${record.tone}`}>
                          {record.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <h3>No matching records</h3>
              <p>Try a different search term.</p>
            </div>
          )}
        </section>

        <div className="erp-side-stack">
          <section className="panel">
            <div className="panel-header">
              <h3>Workflow</h3>
              <span className="status-badge status-badge-neutral">{page.workflow.length}</span>
            </div>

            <div className="timeline">
              {page.workflow.map((step, index) => (
                <div className="timeline-item" key={step.title}>
                  <span aria-hidden="true">{index + 1}</span>
                  <div>
                    <h4>{step.title}</h4>
                    <p>{step.body}</p>
                    <span className="status-badge status-badge-info">{step.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h3>Safeguards</h3>
              <span className="status-badge status-badge-gold">Policy</span>
            </div>

            <ul className="safeguard-list">
              {page.safeguards.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ModuleWorkspace;
