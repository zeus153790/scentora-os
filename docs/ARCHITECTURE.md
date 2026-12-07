# Scentora OS — Architecture

**Status:** Reconciled architecture baseline. `DECISIONS_LOG.md` and the latest explicit Owner approval remain authoritative for business policy. Technical items identified as OPEN require review before implementation or production use.

## 1. Purpose

Scentora OS is an internal, responsive business management system for Scentora by Zeus. It supports fragrance catalogue management, procurement, stock and source-bottle tracking, decant production, point of sale, social-commerce orders, customers, payments, expenses, reporting, audit history, and staff operations.

V1 supports one business at one operating location. It is an internal application, not a public storefront. Customer accounts, loyalty, multi-branch operations, native apps, courier automation, advanced accounting/general ledger, and marketing automation are deferred.

## 2. Approved technology direction

- **Frontend and application:** Next.js with TypeScript, deployed on Vercel.
- **Database:** Supabase-hosted PostgreSQL. PostgreSQL is the single source of truth for business records.
- **Authentication:** Supabase Auth for individual staff identities and sessions.
- **Database schema and migrations:** Drizzle ORM and Drizzle Kit, with version-controlled migrations.
- **Validation:** Zod at application boundaries.
- **UI:** Tailwind CSS and shadcn/ui, with responsive desktop and mobile layouts.
- **File storage:** Supabase Storage for approved business files and product media.
- **Source control:** Private GitHub repository `zeus153790/scentora-os`.

This is the approved direction for the initial implementation. Exact package versions, connection configuration, and deployment settings are OPEN technical details to be confirmed during the relevant implementation phase against current vendor documentation.

## 3. Application architecture

Use a modular monolith for v1. Keep one deployable Next.js application, with clear domain boundaries:

- Identity and access control
- Catalogue and product variants
- Suppliers and purchasing
- Inventory and stock ledger
- Decant production and costing
- Discovery bundles
- Customers and sales/POS
- Orders, payments, refunds, and fulfillment
- Expenses and finance
- Reporting
- Promotions after policy approval
- Audit and system settings

Keep business rules in server-side domain/service modules rather than React components. UI components should call validated server actions or route handlers. The server boundary authenticates the user, validates untrusted input, resolves authorization, and invokes the relevant domain service. A module must not bypass another module's domain service to perform a critical state transition.

Critical business operations must execute atomically, be concurrency-safe and idempotent, and preserve audit attribution. They include goods receipt posting, stock reservation/release, sale posting, decant completion, stock adjustment, payment/refund posting, and expense posting.

## 4. Data and transaction principles

- PostgreSQL is the authoritative record for products, stock, sales, costs, payments, and audit history.
- Use exact decimal database types such as `NUMERIC` for money and millilitres; do not use floating-point types for financial or inventory quantities.
- Record stock changes as append-only inventory movements. Do not silently overwrite historical movements.
- Preserve immutable stock-lot, price, FX, and cost-allocation snapshots.
- Use explicit transaction boundaries for receiving stock, reserving stock, completing sales, refunds, stock adjustments, and decant production.
- Prevent overselling through server-side validation and concurrency-safe stock updates.
- A bottle allocated as a decant source must not simultaneously be available for full-bottle sale.
- Track source-bottle liquid, finished decant units, packaging materials, wastage, and quarantined/damaged stock distinctly.
- Store timestamps as UTC `timestamptz` values and display them in the configured business timezone.

The detailed logical model, integrity constraints, and transaction boundaries are defined in `DATABASE_DESIGN.md`; costing policy and traceability requirements are defined in `DECANT_COSTING.md`.

## 5. Identity and authorization architecture

- Each staff member has an individual Supabase Auth identity. Shared staff logins are prohibited.
- Store application profile data separately from authentication credentials.
- Use database-backed roles and permissions (RBAC), with multiple roles assignable to one user.
- **Approved multi-role behavior: combined permissions.** A user's effective permissions are the union of grants from all active roles assigned to that user.
- Per-user `ALLOW` and `DENY` overrides are supported for governed, audited exceptions. An active explicit `DENY` overrides a role-derived grant and an `ALLOW` override.
- A missing grant, inactive account, inactive/revoked/expired assignment, or failed permission resolution is denied by default.
- Owner-only privileges, ownership transfer, removal of the last Owner, and permission self-escalation must be protected server-side and cannot be obtained through an ordinary role assignment or override.
- Enforce authorization on the server for every protected operation. Hiding a button or page is not authorization.
- Apply PostgreSQL Row Level Security (RLS) to exposed tables and ensure database access paths cannot bypass the intended authorization model.
- Never expose Supabase service-role keys, database passwords, or other privileged secrets in browser code.
- Treat privileged server/database credentials as server-only. If Drizzle connects directly to PostgreSQL, explicitly implement server-side authorization and safe database access; do not assume Supabase Data API RLS identity context automatically follows a direct database connection.
- Staff deactivation must revoke future access while preserving historical records and audit attribution.

The detailed approval rules, data boundaries, and authorization tests are defined in `RBAC_SPECIFICATION.md` and `SECURITY_ARCHITECTURE.md`.

## 6. Environments and deployment

- The current Supabase project `scentora-os-dev` is the development environment only.
- Create a separate Supabase production project before storing real business/customer data.
- Vercel is the deployment platform. GitHub is the source of truth.
- Use separate environments for local development, Vercel preview/staging, and production. Preview/staging must use only non-production Supabase infrastructure.
- Never copy production secrets into client-side variables or commit secrets to Git.
- Keep `www.nexamint.tech` unchanged. The intended internal application domain is `scentora.nexamint.tech`.
- Do not configure the public storefront as part of v1.

Use reviewed migrations committed to Git. Test migrations in development before promotion through preview/staging and production. Do not run production migrations or change production data as part of ordinary development work.

## 7. Observability and audit

Record security-sensitive and business-critical events, including authentication/role administration, direct permission overrides, product and price changes, FX entry/approval, purchasing/receiving, stock movements, decant production, discounts, order completion, payment changes, refunds, expense changes, exports, and permission denials where appropriate.

Audit records should identify the actor, action, affected entity, timestamp, outcome, and relevant before/after values or structured change details. Audit history must not be editable by ordinary staff and must not contain secrets or unnecessary personal data.

## 8. Delivery principles

- Build and test domain foundations before broad UI implementation.
- Implement database migrations and automated tests alongside each domain feature.
- Test permission enforcement at server and database boundaries, including active/inactive users, combined roles, ALLOW/DENY overrides, and denied data paths.
- Keep business calculations deterministic and covered by tests.
- Do not implement a public storefront, payment gateway, courier API, multi-branch support, loyalty programme, or AI recommendations in v1 unless separately approved.

## 9. OPEN technical decisions

The following require technical validation during implementation and must not be guessed:
- Exact Drizzle/Postgres connection method and Supabase pooler mode suitable for Vercel runtime.
- RLS policy strategy for each table and the chosen server-side database access path.
- Whether any critical operations need PostgreSQL functions in addition to application transactions.
- Backup/restore plan and production operational limits for the selected Supabase plan.
- The remaining operational, privacy, costing, promotion, payment, packaging, bundle, pricing, and approval-workflow decisions recorded as OPEN in `DECISIONS_LOG.md`.

Do not treat this architecture document as permission to resolve these items by implementation assumption.

## 10. Phase 1 foundation implementation status

The initial application scaffold now provides a Next.js App Router/TypeScript project with strict static checks, formatting, unit tests, centralized server-side environment parsing, baseline response-security headers, a responsive application shell, and centralized English/Myanmar plus Light/Dark/System preference infrastructure.

The access foundation contains pure, tested server-domain contracts for active-account denial, combined role grants, direct ALLOW/DENY precedence, trusted organization selection, transactional initial-Owner bootstrap planning, and last-Owner protection. The request-scoped Supabase SSR client, request proxy, and authenticated-actor helper are server-only. They do not make the browser responsible for identity or permissions.

The committed Drizzle migration foundation defines organization, profile, membership, RBAC, audit, and idempotency tables with UUID keys, tenant-aware foreign keys, RLS/default-deny policies, and Data API grants limited to member self-read/context discovery. The local-only catalogue migrations add tenant-scoped brands, categories, fragrances, variants and MMK price-history records with composite tenant foreign keys, approved launch-decant database constraints, archive preservation, audit writes, and default-deny RLS/grants. `0003_local_application_runtime.sql` adds a deliberately loopback-only direct PostgreSQL adapter: a restricted login role can enter a NOLOGIN runtime role only through an explicit transaction that installs actor and organization context with `SET LOCAL`. Server-side Supabase Auth verification and database membership/RBAC resolution remain the primary enforcement layer; direct connection identity is not claimed to inherit a Supabase JWT. Browser catalogue writes are validated server actions and are backed by the same transaction/audit path. These flows are verified only in a local PostgreSQL environment and require a new isolated local Auth project; they have not been applied to Supabase, `scentora-os-dev`, or production. O-013's isolated authenticated Data API/JWT and S-15 Vercel Preview evidence passed, but O-013 remains OPEN pending Founder review and explicit closure. It is still required before any Supabase-hosted/Vercel direct runtime adapter or application Data API exposure. See `DATABASE_FOUNDATION_RUNBOOK.md`, `O013_POC_RESULTS.md`, and `O013_DECISION_RECOMMENDATION.md`.


---

## Founder-approved SaaS and final priority addendum — 30 November 2026

Scentora OS is internal-first for Scentora by Zeus but must be tenant-ready for future monthly subscribers (small decant sellers and larger fragrance shops). This supersedes any statement above implying permanent single-business architecture. One main location initially; multiple locations supported by the data model.

Mandatory organization context applies to every tenant-owned record and all files, reports, exports, jobs and caches. See SAAS_MULTI_TENANCY.md. O-013 must prove Drizzle connection, pooler, runtime DB role and RLS/grants in an isolated environment. No writes to existing scentora-os-dev without explicit Owner approval.

Founder priorities: foundation/security first; then dependency order. POS cash sessions required; negative stock blocked; products/suppliers archived; supplier deposits/partial/multiple payments supported; independent stock adjustment approvals with Manager within Owner-configured threshold only. Existing order, shipment, payment, COD, return and refund decisions are consolidated in BUSINESS_WORKFLOWS.md and APPROVAL_WORKFLOWS.md.
