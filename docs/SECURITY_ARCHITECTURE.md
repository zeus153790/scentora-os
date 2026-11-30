# Scentora OS — Application Architecture and Security Specification

**Status:** Draft for owner review; no application implementation authorized by this document alone  
**Product:** Internal POS, inventory, procurement, decant production and operations system  
**Deployment target:** `scentora.nexamint.tech`  
**Architecture style:** Modular monolith

## 1. Purpose and scope

This document defines the application boundary, deployment model and minimum security requirements for the first internal release. It complements `DATABASE_DESIGN.md` and `DECANT_COSTING.md`.

The v1 system is for one Scentora business and one operating location. It must support desktop and mobile browser layouts. A public storefront, multi-branch operations, native mobile apps and third-party courier automation are outside the initial scope.

## 2. Approved technology baseline

- Next.js with TypeScript for the web application and server-side application layer.
- PostgreSQL on Supabase as the single source of truth.
- Supabase Auth for staff identity and authentication.
- Supabase Storage for product images and private supplier documents.
- Drizzle ORM and Drizzle Kit for typed database access and reviewed schema migrations.
- Zod for server-boundary input validation.
- Tailwind CSS and shadcn/ui for the responsive interface.
- Vercel for application hosting and deployments.
- GitHub as the source repository and change history.

Use a modular monolith with domain modules, not microservices. Keep business rules in server-side domain/service functions, not React components.

## 3. Application layers and domain modules

Recommended logical layers:

1. **Presentation:** responsive pages, forms, tables, dialogs and dashboards.
2. **Server actions/API boundary:** authenticated requests, schema validation, permission checks and safe error handling.
3. **Domain services:** business workflows and state transitions.
4. **Data access:** Drizzle queries and narrowly scoped database functions.
5. **Database:** constraints, transactions, immutable ledgers and audit records.
6. **External integrations:** optional FX reference retrieval and future integrations, isolated behind adapters.

Initial domain modules:
- Identity and access control
- Catalogue and pricing
- Suppliers and purchasing
- Goods receiving and FX approval
- Inventory and stock counts
- Decant production and costing
- Customers and sales/POS
- Payments and refunds
- Fulfillment
- Expenses and reporting
- Audit and settings

A module must not bypass another module's domain service to perform a critical state transition.

## 4. Authentication and staff lifecycle

- Every staff member has an individual Supabase Auth account; shared staff accounts are prohibited.
- Application profile records reference the Auth user ID. Passwords and authentication secrets are never stored in application tables.
- Staff accounts have an explicit active/inactive state. Deactivated staff must be denied application access even if their Auth session remains valid.
- Require verified identity/contact according to the chosen Supabase Auth configuration before granting operational access.
- Owner-controlled invitation and onboarding; do not expose public self-registration for staff.
- Session expiration, recovery, MFA availability and account recovery settings must be configured and tested before production.
- Never rely on client-supplied user IDs, role names or permission lists as proof of identity or authority.

## 5. Authorization model

Use the approved combined RBAC model:
- A user may hold multiple roles.
- Role permissions are additive.
- Direct per-user overrides support explicit ALLOW and DENY effects.
- An explicit DENY overrides a role grant.
- No grant means denied.
- Inactive users and failed authorization resolution are denied.
- Overrides require a reason and audit record. Owner-only actions and owner assignment must not be self-grantable.

Permission checks must run on every server-side operation that reads or changes protected data. Hiding a button or route is only a usability measure, never the security boundary.

Permission keys must be stable strings (for example, `inventory.adjust`, `goods_receipts.post`, `fx_rates.enter`, `fx_rates.approve`, `refunds.approve`). Avoid hard-coding role-name comparisons in business logic.

FX policy is fixed by the costing/database specifications: Owner and Administrator can enter and approve; Manager can enter proposed rates but cannot approve; other staff are view-only. A required pending approval blocks goods receipt posting.

## 6. Approved v1 role matrix and sensitive-data boundaries

The approved role structure is Owner, Administrator, Manager, Sales Staff, Inventory Staff, and Accountant. Fulfillment Staff is optional future scope. Use granular permission keys and server-side field-level/data-scope enforcement; do not rely on UI visibility.

### Approval authority

- **Discretionary sales discounts:** Owner or Administrator approval is required for every discount in v1. Sales Staff and Manager cannot approve discounts.
- **Refunds:** Owner or Administrator approval is required for every refund, regardless of amount. Manager cannot approve or post refunds.
- **Stock adjustments:** Inventory Staff may submit requests with reasons and evidence. Manager approval is disabled until the Owner configures a threshold and measurement basis. Once configured, Manager may approve eligible within-threshold adjustments. Whether Manager approval must be independent of the request, count, or preparation is OPEN (O-025). Above threshold requires Owner or Administrator.
- **FX:** Owner/Administrator enter and approve; Manager may submit a proposed rate but cannot approve; other staff are view-only. Pending approval blocks goods receipt posting.
- Administrator cannot transfer ownership, remove the last Owner, or grant themselves Owner-only authority.

### Accountant role — restricted by design

Accountant access is limited to bookkeeping and reconciliation, not general business intelligence.

**Allowed:** payment records/references and settlement reconciliation; expense drafts, receipts, categories and posted expense records; cash-session totals/reconciliation differences if enabled; aggregate period totals by payment method and expense category; aggregate revenue, expense and COGS figures required for bookkeeping; narrowly scoped accounting exports that omit customer identifiers and detailed commercial breakdowns.

**Denied by default:** customer names/contact details/addresses/conversations and customer-level histories; order-line/customer linkage and customer spending; SKU/product sales rankings, velocity, demand, channel/campaign performance; pricing strategy, discounts and promotion administration; supplier directory, negotiated terms and supplier price history (specific invoice access requires a separate task-specific grant); detailed SKU/location inventory and movement history; SKU-level unit costs, margins and profitability (aggregate COGS may be visible for bookkeeping); user/role/permission administration, security settings and audit-log administration; approvals for refunds, discounts, FX, stock adjustments, goods receipts or inventory/decant movements; bulk export of customer, order, supplier, product-performance or inventory data.

**Implementation safeguards:**
1. Enforce permissions and row/column/data-scope restrictions on the server and database access path. Do not retrieve restricted data and merely hide it in the browser.
2. Prefer purpose-built aggregate accounting views over unrestricted queries.
3. Keep view and export permissions separate. Log every allowed export with actor, report type, filters, timestamp and row count.
4. Do not grant Accountant broad SQL/database access, privileged storage access, or unrestricted audit-log access.
5. Temporary exceptions require Owner authorization, a reason, an expiry, an audit record and revocation after the task. Do not let an Accountant grant or approve their own access.
6. Test denied access through direct API/server requests as well as the UI.

At launch, the Owner may perform all work using the Owner account. Do not create dummy staff accounts or weaken the staff policy. When hiring, create individual accounts and grant only the required role(s).

## 7. Database access and RLS boundary

This is a security-critical design decision and must be validated in a proof of concept before production data is used.

- Supabase PostgreSQL is authoritative.
- Drizzle direct PostgreSQL connections do not automatically inherit the end user's Supabase JWT or the same RLS context as Supabase Data API requests.
- The server must authenticate the request, resolve the current Auth user, check active status and permissions, then invoke narrowly scoped domain operations.
- Never expose a Supabase service-role key, database password or privileged connection string to browser code, public runtime configuration or client bundles.
- Use separate least-privilege database credentials/roles where feasible. Any privileged server connection must remain server-only and must not be callable through arbitrary client-supplied SQL or table/column names.
- Enable RLS on tables exposed through Supabase APIs. Define and test explicit policies. Do not assume RLS protects a separate privileged Drizzle connection.
- Critical posting workflows should execute atomically through reviewed transactions and, where appropriate, narrowly scoped SQL functions with validated parameters.
- Do not mix unrestricted Supabase client writes and Drizzle writes to the same business tables without a documented consistency and authorization model.

Before implementation, choose and document the exact connection approach for Vercel serverless (including Supabase pooler mode, connection limits and transaction behavior). Test migrations and transactions against the selected connection.

## 8. Critical business-operation safeguards

The following operations must be server-authorized, transactional, concurrency-safe and idempotent:
- Goods receipt posting and stock-lot creation
- FX approval and receipt-posting gate
- Stock reservation and release
- Sale posting and stock consumption
- Decant batch completion and liquid/packaging consumption
- Stock count adjustment
- Payment/refund posting
- Expense posting

Use database constraints and transaction-level checks in addition to Zod validation. Never trust a total, unit cost, stock balance, permission result or state transition supplied by the browser. Recalculate authoritative values on the server.

Posted inventory and financial records are immutable. Correct them with linked reversal/adjustment records.

## 9. Audit and operational security

Record actor, action, target entity, timestamp, outcome and relevant before/after values for sensitive operations, including:
- Login/account lifecycle events where available
- Role assignments and permission overrides
- Catalogue and price changes
- Supplier, purchase and goods receipt changes
- FX entry, approval and reference observations
- Inventory movements and adjustments
- Decant production and wastage
- Sales, discounts, payments and refunds
- Expense approvals and settings changes

Audit records must not contain passwords, access tokens, database credentials or unnecessary sensitive customer details. Ordinary staff must not edit or delete audit history.

Apply server-side input validation, output encoding, safe error messages, rate limiting on authentication-sensitive endpoints, secure cookies/session handling and dependency updates. Uploads must validate file type/size and use private storage for supplier invoices and sensitive documents.

## 10. Environment and deployment strategy

Maintain separate environments:
- **Local development:** developer machine and non-production credentials/data.
- **Preview/staging:** Vercel preview deployments connected only to a non-production Supabase project.
- **Production:** `scentora.nexamint.tech` connected to a separate production Supabase project.

Do not use production customer, staff or supplier data in development/preview. Do not point preview deployments at the production database.

Store secrets in the relevant environment's secret manager. Keep only explicitly public configuration in `NEXT_PUBLIC_*` variables. Document every required variable in an example env file using placeholders only.

Use reviewed migrations committed to Git. Apply migrations to development first, test them, then promote through preview/staging and production with backup/rollback planning. Never manually edit production schema as the normal workflow.

The existing `www.nexamint.tech` site must remain unchanged. Only the approved Scentora subdomain should be connected to the Scentora application. Do not change apex or www DNS records as part of this project unless the owner explicitly approves a specific change.

## 11. Testing and release gates

Before a feature is accepted:
- Unit tests cover domain rules and permission resolution.
- Integration tests cover database constraints and transactional workflows.
- Authorization tests cover every role, multiple-role combinations, ALLOW/DENY overrides, inactive accounts and unauthenticated requests.
- Concurrency/idempotency tests cover stock reservation, goods receipt, sale posting and decant completion.
- UI tests cover desktop and mobile layouts and important workflows.
- Migration tests prove a clean database can be created from committed migrations.
- Secrets scan and dependency/security checks pass.

No production release until authentication, authorization, backup/recovery, audit, migration and critical workflow tests pass.

## 12. Implementation sequence

1. Repository/app skeleton, linting, formatting, TypeScript and test framework.
2. Environment configuration and Supabase Auth integration.
3. Profiles, roles, permissions, user-role assignments and per-user overrides.
4. Server authorization boundary and database connection proof of concept.
5. Audit foundation and migration workflow.
6. Catalogue and pricing.
7. Procurement, FX approval and goods receiving.
8. Inventory ledger and reservations.
9. Decant production and costing.
10. POS/orders, payments, refunds and fulfillment.
11. Reporting, responsive polish and operational hardening.

Build vertical slices with tests; do not generate the entire application in one Codex task.

## 13. Decisions still requiring owner approval

- The v1 role structure, discount/refund approval authority, threshold-based stock-adjustment approval, and restricted Accountant data boundary are approved. The Owner must still configure the stock-adjustment threshold and measurement basis before Manager approvals can be enabled. Whether Manager approval must be independent of the request, count, or preparation remains OPEN (O-025), as does whether an Owner or Administrator may approve their own discount/refund request (O-024).
- Exact Supabase Auth configuration, MFA requirement and staff invitation process.
- Exact Drizzle connection/pooler strategy and RLS/privileged-operation pattern, proven with a security-focused prototype.
- Backup, recovery point and recovery time expectations.
- Remaining costing decisions listed in `DECANT_COSTING.md`.
- Remaining operational decisions listed in `DATABASE_DESIGN.md`.

Until these decisions and the implementation plan are reviewed, this document is a design baseline, not permission to deploy production code or production migrations.


---

## Authorization and integrity for bundles and campaigns

- Bundle creation/editing/pricing and campaign administration require dedicated permission keys and server-side checks.
- Bundle reservation, component consumption, sale posting and cancellation release must be atomic, concurrency-safe and idempotent.
- Promotion draft, preview, approval, activation and redemption must be separately permissioned and audited. Until O-018 through O-020 are resolved, activation/redemption endpoints remain disabled server-side.
- Every applied discount retains approval or approved campaign reference and immutable price snapshot. Campaigns cannot bypass Owner/Admin discretionary-discount approval.
- Segment, SKU, packaging, bundle and campaign analytics remain subject to Accountant restrictions.


---

## Founder-approved SaaS and approval addendum — 30 November 2026

### Multi-tenant isolation
Scentora OS must support future independent business tenants. The shared-schema organization_id model is the current design direction, conditional on O-013 proof. Every tenant-owned record, nested resource, file, report, export, cache and background job must use server-verified organization membership. A guessed UUID or client-supplied organization ID never grants access. Cross-tenant foreign keys must be rejected. Test tenant A against tenant B for all CRUD and export paths.

### Approval separation
The Owner approved strict requester/approver separation for sensitive actions wherever practical. No self-approval fallback is permitted. Stock adjustment approver must differ from requester, counter and preparer. If no independent approver exists, leave request pending. Manager may approve only within Owner-configured threshold; until configured, Owner/Admin only. Discretionary discounts and all refunds require Owner/Admin approval.

### POS and supplier safeguards
Cash sessions are required. Opening, drawer movements, expected close, counted close and variance must be auditable. Supplier deposits/partial/multiple payments require immutable allocations and reconciliation. Payment verification evidence, settlement and COD courier remittance must remain distinct.

### MFA and residual risk
MFA is optional for staff initially; design for later enforcement and encourage Owner/Admin enrollment. O-012 must define recovery/session revocation before production. Screenshot payment evidence is accepted by Owner policy but is not independent settlement proof; preserve duplicate detection, reference, verifier, timestamp, dispute and escalation controls.

### Current production gate
Strong security is a design target, not a certification. O-013 proof, tenant tests, RLS/grant tests, security test suite, backup restore and explicit Owner acceptance remain required.
