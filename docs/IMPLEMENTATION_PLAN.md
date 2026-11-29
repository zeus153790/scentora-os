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
