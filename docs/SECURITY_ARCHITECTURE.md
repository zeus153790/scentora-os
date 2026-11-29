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

## 6. Database access and RLS boundary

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

## 7. Critical business-operation safeguards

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

## 8. Audit and operational security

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

## 9. Environment and deployment strategy

Maintain separate environments:
- **Local development:** developer machine and non-production credentials/data.
- **Preview/staging:** Vercel preview deployments connected only to a non-production Supabase project.
- **Production:** `scentora.nexamint.tech` connected to a separate production Supabase project.

Do not use production customer, staff or supplier data in development/preview. Do not point preview deployments at the production database.

Store secrets in the relevant environment's secret manager. Keep only explicitly public configuration in `NEXT_PUBLIC_*` variables. Document every required variable in an example env file using placeholders only.

Use reviewed migrations committed to Git. Apply migrations to development first, test them, then promote through preview/staging and production with backup/rollback planning. Never manually edit production schema as the normal workflow.

The existing `www.nexamint.tech` site must remain unchanged. Only the approved Scentora subdomain should be connected to the Scentora application. Do not change apex or www DNS records as part of this project unless the owner explicitly approves a specific change.

## 10. Testing and release gates

Before a feature is accepted:
- Unit tests cover domain rules and permission resolution.
- Integration tests cover database constraints and transactional workflows.
- Authorization tests cover every role, multiple-role combinations, ALLOW/DENY overrides, inactive accounts and unauthenticated requests.
- Concurrency/idempotency tests cover stock reservation, goods receipt, sale posting and decant completion.
- UI tests cover desktop and mobile layouts and important workflows.
- Migration tests prove a clean database can be created from committed migrations.
- Secrets scan and dependency/security checks pass.

No production release until authentication, authorization, backup/recovery, audit, migration and critical workflow tests pass.

## 11. Implementation sequence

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

## 12. Decisions still requiring owner approval

- Final detailed role-to-permission matrix beyond the already approved FX policy.
- Exact Supabase Auth configuration, MFA requirement and staff invitation process.
- Exact Drizzle connection/pooler strategy and RLS/privileged-operation pattern, proven with a security-focused prototype.
- Backup, recovery point and recovery time expectations.
- Remaining costing decisions listed in `DECANT_COSTING.md`.
- Remaining operational decisions listed in `DATABASE_DESIGN.md`.

Until these decisions and the implementation plan are reviewed, this document is a design baseline, not permission to deploy production code or production migrations.
