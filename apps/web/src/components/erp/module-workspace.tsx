"use client";

import { useMemo, useState } from "react";

import type { ModulePageDefinition, StatusTone } from "@/lib/demo/operations-data";

export function ModuleWorkspace({ page }: Readonly<{ page: ModulePageDefinition }>) {
  const [activeTab, setActiveTab] = useState(page.tabs[0] ?? "Overview");
  const [query, setQuery] = useState("");

  const filteredRecords = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (!normalized) return page.records;

    return page.records.filter((record) =>
      [record.id, record.title, record.subtitle, record.status, ...record.metadata]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [page.records, query]);

  return (
    <section className="erp-workspace">
      <header className="erp-hero">
        <div>
          <span className="status-pill status-pill-gold">{page.eyebrow}</span>
          <h2>{page.title}</h2>
          <p>{page.description}</p>
        </div>

        <div className="erp-hero-actions">
          <button className="button button-primary" type="button">
            {page.primaryAction}
          </button>
          <button className="button button-secondary" type="button">
            {page.secondaryAction}
          </button>
        </div>
      </header>

      <aside className="erp-notice">
        <strong>Protected preview</strong>
        <p>{page.notice}</p>
      </aside>

      <nav className="erp-tabs" aria-label={`${page.title} sections`}>
        {page.tabs.map((tab) => (
          <button
            aria-current={activeTab === tab ? "page" : undefined}
            key={tab}
            onClick={() => setActiveTab(tab)}
            type="button"
          >
            {tab}
          </button>
        ))}
      </nav>

      <section className="kpi-grid" aria-label="Key metrics">
        {page.metrics.map((metric) => (
          <article className="kpi-card" key={metric.label}>
            <div>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </div>
            <p>{metric.helper}</p>
            {metric.trend ? <Badge tone={metric.tone ?? "neutral"}>{metric.trend}</Badge> : null}
          </article>
        ))}
      </section>

      <section className="erp-two-column">
        <article className="panel panel-large">
          <div className="panel-header">
            <div>
              <p className="eyebrow">{activeTab}</p>
              <h3>{page.title} records</h3>
            </div>
            <label className="table-search">
              <span className="sr-only">Search records</span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search records…"
                type="search"
                value={query}
              />
            </label>
          </div>

          <div className="data-list">
            {filteredRecords.length > 0 ? (
              filteredRecords.map((record) => (
                <article className="data-row" key={record.id}>
                  <div>
                    <span className="record-id">{record.id}</span>
                    <h4>{record.title}</h4>
                    <p>{record.subtitle}</p>
                    <div className="metadata-row">
                      {record.metadata.map((item) => (
                        <span key={item}>{item}</span>
                      ))}
                    </div>
                  </div>

                  <div className="data-row-side">
                    {record.amount ? <strong>{record.amount}</strong> : null}
                    <Badge tone={record.tone}>{record.status}</Badge>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <h3>No matching records</h3>
                <p>Adjust your search or switch section tabs.</p>
              </div>
            )}
          </div>
        </article>

        <aside className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Workflow</p>
              <h3>Operational rules</h3>
            </div>
          </div>

          <div className="timeline">
            {page.workflow.map((step, index) => (
              <article className="timeline-item" key={step.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h4>{step.title}</h4>
                  <p>{step.body}</p>
                  <Badge tone="info">{step.status}</Badge>
                </div>
              </article>
            ))}
          </div>
        </aside>
      </section>

      <section className="erp-chart-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Performance</p>
              <h3>Trend preview</h3>
            </div>
          </div>
          <DemoBars />
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Safeguards</p>
              <h3>Integration boundaries</h3>
            </div>
          </div>
          <ul className="safeguard-list">
            {page.safeguards.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </section>
    </section>
  );
}

function Badge({
  children,
  tone,
}: Readonly<{
  children: React.ReactNode;
  tone: StatusTone;
}>) {
  return <span className={`status-badge status-badge-${tone}`}>{children}</span>;
}

function DemoBars() {
  const bars = [42, 64, 38, 72, 58, 86, 61, 78, 52, 90, 69, 74];

  return (
    <div className="demo-chart" aria-label="Demo chart">
      {bars.map((height, index) => (
        <span key={`${height}-${index}`} style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}