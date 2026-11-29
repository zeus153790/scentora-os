# Scentora OS — Implementation Plan

**Approach:** small vertical slices in a modular monolith.

## Phase 0 — Specifications and environment readiness
Review product requirements, workflows, database, costing, security and decisions log. Resolve launch-blocking rules or explicitly disable affected workflows. Confirm development Supabase and Vercel preview environments. Prove Drizzle connection/pooler and RLS/server authorization. Production must use a separate database. Document backup/recovery before launch.

## Phase 1 — Foundation
Next.js/TypeScript skeleton, lint/format/typecheck/test setup, environment validation, Supabase Auth, Owner bootstrap, profiles/roles/permissions, audit foundation and responsive shell.

Exit: Owner sign-in works; unauthenticated/inactive users denied; no public staff registration; secrets remain server-side; authorization tests pass.

## Phase 2 — Catalogue and pricing
Brands, fragrances, variants, SKUs, packaging, condition, volume and price history.

Exit: retail/tester/decant are distinct; duplicate SKUs blocked; history retained.

## Phase 3 — Procurement and receiving
Suppliers, private documents, purchase orders, partial receipts, FX proposal/approval, receipt posting and stock lots.

Exit: purchase order alone creates no stock; pending required FX blocks posting; accepted/rejected quantities separate; posting atomic/idempotent. Do not post landed cost until allocation policy is approved.

## Phase 4 — Inventory
Movement ledger, stock lots, reservations, allocations, physical bottle identity, remaining ml, stock counts and adjustment approvals.

Exit: ledger-derived balance; reservations prevent overselling; source bottle cannot be sold and decanted simultaneously; Manager adjustment approval disabled until threshold configured; posted movements immutable.

## Phase 5 — Decant production and costing
Batches, liquid/packaging inputs, outputs, wastage and finished stock lots.

Exit: actual ml recorded; accepted output alone becomes sellable; wastage explicit; cost allocation follows approved policy; completion atomic/idempotent.

## Phase 6 — POS, orders, payments and refunds
POS/social orders, customer records, order states, reservations, sale posting, payments, COD and refunds.

Exit: order/payment/fulfillment states independent; discounts/refunds Owner/Admin-approved; COGS from historical allocations; duplicate retries prevented.

## Phase 7 — Expenses, reports and hardening
Expense workflow, role-scoped reports, restricted Accountant views, export audit, backup/restore exercise and production readiness.

Exit: revenue/COGS/gross profit/expenses clearly separated; Accountant restrictions tested through UI, API and exports; critical tests pass; production environment isolated.

## Release gates
No production release until clean migration tests, authentication/authorization tests, inventory/financial transaction tests, concurrency/idempotency tests, backup/restore test, audit verification, secrets/dependency checks and Owner acceptance are complete.


---

## Revised staged delivery plan

### Phase 0 — Specification and environment readiness
Align approved decisions and open items. Verify local development, Supabase development, Vercel preview and GitHub workflow. Prove Drizzle connection/pooler and RLS/server authorization with non-production data. Production uses a separate Supabase project. Document secrets, backup and rollback.

### Phase 1 — Foundation
Next.js/TypeScript skeleton, lint/format/typecheck/test setup, environment validation, responsive shell, Supabase Auth, Owner bootstrap, profiles, RBAC, permission resolution and audit.
**Exit:** Owner sign-in, inactive/unauthenticated denial, no public staff registration, server-side permission tests, secrets server-only.

### Phase 2 — Catalogue, packaging and pricing
Brands, fragrances, segments, technical attributes, variants, four decant sizes, retail/tester bottles, packaging supplies, packaging-specific decant SKUs and price history.
**Exit:** unsupported sizes rejected; same fragrance/size can have multiple packaging SKUs; packaging supply/cost linked; retail/tester distinction and price history retained.

### Phase 3 — Procurement, FX and receiving
Suppliers, purchase orders, partial receipts, invoice evidence, manual FX proposal/approval, accepted/rejected quantities and stock-lot posting.
**Exit:** PO alone creates no stock; pending FX blocks posting; accepted stock traceable; posting atomic/idempotent. Landed-cost posting blocked until O-001/O-002 resolved.

### Phase 4 — Inventory and bottle tracking
Movement ledger, lots, physical bottle identities, remaining ml, source-bottle allocation, reservations, stock counts and adjustment approvals.
**Exit:** ledger reconciles; no double sale/decant allocation; reservation concurrency tests pass; until threshold is configured, all adjustments require Owner/Admin.

### Phase 5 — Decant production and costing
Batches, liquid/packaging inputs, actual ml, accepted/rejected output, wastage and cost allocation.
**Exit:** only four sizes; actual liquid/packaging consumption; only accepted units sellable; atomic/idempotent completion. Incomplete costs cannot be represented as final profit.

### Phase 6 — Discovery bundles
Component recipes, availability, reservation, sale, cancellation, refund traceability and COGS.
**Exit:** mixed-fragrance bundle consumes exact component SKUs/lots atomically; shortage prevents partial reservation/sale; retries cannot double-consume. Pre-packed bundle stock disabled pending O-021.

### Phase 7 — POS, orders, payments and refunds
POS/social channels, order lifecycle, reservations, payments, COD, discount approval, refunds and fulfillment.
**Exit:** order/payment/fulfillment states independent; every discretionary discount and refund requires Owner/Admin approval; COGS uses historical allocations.

### Phase 8 — Expenses and reporting
Expenses, aggregate finance reports, segment/size/packaging/bundle analysis, role-scoped views and audited exports.
**Exit:** revenue, COGS, gross profit and operating expenses separated; Accountant restrictions tested through direct server requests and exports.

### Phase 9 — Promotions (after policy approval)
Campaign creation, approval/activation, eligibility, stacking, limits, price snapshots and margin safeguards.
**Exit:** O-018 to O-020 approved; discount-policy bypass impossible; calculations and schedule boundaries tested.

### Phase 10 — Operational hardening and launch readiness
Responsive usability, performance, monitoring, backup/restore rehearsal, audit, security/dependency scans, data-import rehearsal, staff training and Owner acceptance.
**Exit:** production release gates pass; production deployment requires explicit Owner approval.

### Standard phase gate
Codex states scope/assumptions; Owner approves policy-affecting assumptions; implement one vertical slice; run relevant tests; review migration/diff; demonstrate success/failure paths; update docs; Owner accepts before next phase.
