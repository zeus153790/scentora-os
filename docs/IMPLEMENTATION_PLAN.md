# Scentora OS — Implementation Plan

**Strategy:** foundation/security first, then dependency-ordered vertical slices. This is the sole operative sequence.

## Phase 0 — Documentation and technical readiness
Reconcile approved decisions/docs; inspect repo/environment read-only; choose isolated proof target; prove Drizzle/Postgres connection, pooling, runtime role, tenant context and RLS/grants; define environments/secrets. Do not modify existing `scentora-os-dev` without explicit Owner approval.
**Exit:** Owner approves docs; O-013 proof passes; isolated migration/test workflow verified; no conflict blocks foundation.

## Phase 1 — Secure foundation
Next.js/TypeScript scaffold; lint/format/typecheck/tests; env validation; Supabase Auth; Owner bootstrap; profiles; organizations/membership/tenant context; RBAC; audit; idempotency; responsive shell; foundational RLS/grants.
**Exit:** Owner login; inactive/unauthenticated denial; tenant isolation tests; no public staff signup; direct server authorization; reproducible migrations; secrets server-only.

**Verified foundation status (7 December 2026):** The local task branch contains the App Router/TypeScript scaffold, strict tooling, centralized environment parsing, server-only Supabase Auth client/proxy boundary, tested RBAC/tenant-context/Owner-bootstrap contracts, responsive shell, localization, and theme preference infrastructure. Committed Drizzle migrations define the Phase 1 organization, access, audit, and idempotency schema plus default-deny RLS/grants. The local Phase 2 catalogue foundation adds tenant-scoped brands, categories, fragrances, variants and MMK price history; it enforces approved decant sizes, archive preservation, composite tenant foreign keys, audit events, and no Data API grants. The current local browser milestone adds a loopback-only restricted runtime role, transaction-local actor/organization context, authenticated server actions, a one-time local Owner setup, and usable catalogue forms/listing/search/filter/pagination/archival/price history. It has passed only against an ephemeral local PostgreSQL cluster; no application migration was applied remotely and no Owner account is bootstrapped until an isolated local Auth project is configured. Separately, isolated O-013 Data API/JWT and S-15 Preview lifecycle verification passed, but O-013 remains OPEN pending Founder review and explicit closure. It is not authority to use the PoC credentials/configuration, expose application tables through the Data API, or introduce a Supabase-hosted/Vercel direct runtime adapter.

## Phase 2 — Organization settings, catalogue and packaging
Settings, currency/timezone, one main location (multi-location schema), brands/fragrances/attributes/segments/variants/SKUs/prices/archive, packaging supplies/designs/compatibility.
**Exit:** 2/5/10/30ML only; retail/tester/decant distinct; archive preserves history; price snapshots stable.

## Phase 3 — Suppliers, purchasing, FX and receiving
Suppliers, POs, invoices, partial receipts, manual FX proposal/approval, obligations, supplier deposits/partial/multiple payment allocations, stock-lot posting.
**Exit:** PO creates no stock; FX pending blocks; accepted quantities post once; supplier balances reconcile. Final landed cost waits O-001/O-002; direct receipts wait O-017.

## Phase 4 — Inventory and bottle tracking
Ledger, lots, single active location, reservations, counts, adjustments, physical bottle identity/allocation/ml.
**Exit:** ledger reconciles; negative stock impossible; concurrency reservation tests pass; no bottle double allocation; until threshold set Owner/Admin only.

## Phase 5 — Decant production and costing
Batches, actual liquid/packaging inputs, accepted/rejected outputs, wastage and cost trace.
**Exit:** atomic/idempotent completion; only accepted units sellable. Costing blocked where O-003–O-006 affect correctness.

## Phase 6 — POS and Sales
Mandatory cash sessions, drawer movements, closing reconciliation, sale snapshots, stock/payment linkage.
**Exit:** cash sale requires open session; close records expected/count/variance; posting atomic/idempotent. Variance approval details O-026.

## Phase 7 — Orders, Payments and Fulfillment
Social orders, reservation/edit history, partial shipments, evidence/verification, COD/remittance, refund, complaint/return/quarantine/replacement.
**Exit:** order/payment/shipment states independent; approved rules and separation enforced; refund cap; concurrency/idempotency. Reservation edge details O-008.

## Phase 8 — Customers, Expenses and Finance
Customer profiles/communications/privacy; expenses and operational reconciliation.
**Exit:** Accountant scope/export tests; expense posting waits O-010; formal accounting recognition O-027.

## Phase 9 — Bundles and Promotions
Component bundle definitions, snapshots, availability and COGS; campaign draft/preview.
**Exit:** component atomicity; prepacked stock disabled O-021; activation/auto-apply disabled until O-018–020 approved.

## Phase 10 — Reporting and operational hardening
Dashboards, role-scoped reports/exports, performance, accessibility, monitoring, security scans, backup restore, data-import rehearsal, training and SaaS architecture review.
**Exit:** all release gates pass, Owner accepts, production DB isolated, explicit production deploy approval.

Every phase: state scope/dependencies/OPEN items; Owner approves assumptions; implement one vertical slice; test success/denial/failure/retry/concurrency; review migration/diff; update docs; demonstrate; Owner accepts before next phase. No production data/migration, paid service, external integration, DNS change or production deployment without explicit approval.
