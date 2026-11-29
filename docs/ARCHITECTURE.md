# Scentora OS — Architecture

## 1. Purpose

Scentora OS is an internal, responsive business management system for Scentora by Zeus. It supports fragrance catalogue management, procurement, stock and source-bottle tracking, decant production, point of sale, social-commerce orders, customers, payments, expenses, reporting, and staff operations.

The initial product is an internal application, not a public storefront.

## 2. Approved technology direction

- **Frontend and application:** Next.js with TypeScript, deployed on Vercel.
- **Database:** Supabase-hosted PostgreSQL. PostgreSQL is the single source of truth for business records.
- **Authentication:** Supabase Auth for individual staff identities and sessions.
- **Database schema and migrations:** Drizzle ORM and Drizzle Kit, with version-controlled migrations.
- **Validation:** Zod at application boundaries.
- **UI:** Tailwind CSS and shadcn/ui, with responsive desktop and mobile layouts.
- **File storage:** Supabase Storage for approved business files and product media.
- **Source control:** Private GitHub repository `zeus153790/scentora-os`.

This is the approved direction for the initial implementation. Exact package versions, connection configuration, and deployment settings are to be confirmed during implementation against current vendor documentation.

## 3. Application architecture

Use a modular monolith for v1. Keep one deployable Next.js application, with clear domain boundaries:

- Identity and access control
- Catalogue and product variants
- Suppliers and purchasing
- Inventory and stock ledger
- Decant production and costing
- Customers and sales/POS
- Orders, payments, refunds, and fulfillment
- Expenses and finance
- Reporting
- Audit and system settings

Keep business rules in server-side domain/service modules rather than React components. UI components should call validated server actions or route handlers. Critical business operations must execute atomically in database transactions or carefully designed database functions.

## 4. Data and transaction principles

- PostgreSQL is the authoritative record for products, stock, sales, costs, payments, and audit history.
- Use exact decimal database types such as `NUMERIC` for money and millilitres; do not use floating-point types for financial or inventory quantities.
- Record stock changes as append-only inventory movements. Do not silently overwrite historical movements.
- Preserve immutable stock-lot cost information and trace cost allocation to the source lot.
- Use explicit transaction boundaries for receiving stock, reserving stock, completing sales, refunds, stock adjustments, and decant production.
- Prevent overselling through server-side validation and concurrency-safe stock updates.
- A bottle allocated as a decant source must not simultaneously be available for full-bottle sale.
- Track source-bottle liquid, finished decant units, packaging materials, wastage, and quarantined/damaged stock distinctly.
- Store timestamps consistently and display them in the business user's configured timezone.

## 5. Identity and authorization architecture

- Each staff member has an individual Supabase Auth identity. Shared staff logins are prohibited.
- Store application profile data separately from authentication credentials.
- Use database-backed roles and permissions (RBAC), with multiple roles assignable to one user.
- **Approved multi-role behavior: combined permissions.** A user's effective permissions are the union of permissions granted by all active roles assigned to that user.
- Enforce authorization on the server for every protected operation. Hiding a button or page is not authorization.
- Apply PostgreSQL Row Level Security (RLS) to exposed tables and ensure database access paths cannot bypass the intended authorization model.
- Never expose Supabase service-role keys, database passwords, or other privileged secrets in browser code.
- Treat privileged server/database credentials as server-only. If Drizzle connects directly to PostgreSQL, explicitly implement server-side authorization and safe database access; do not assume Supabase Data API RLS identity context automatically follows a direct database connection.
- Staff deactivation must revoke future access while preserving historical records and audit attribution.

## 6. Environments and deployment

- The current Supabase project `scentora-os-dev` is the development environment only.
- Create a separate Supabase production project before storing real business/customer data.
- Vercel is the deployment platform. GitHub is the source of truth.
- Use separate environment variables for local development, Vercel preview, and production.
- Never copy production secrets into client-side variables or commit secrets to Git.
- Keep `www.nexamint.tech` unchanged. The intended internal application domain is `scentora.nexamint.tech`.
- Do not configure the public storefront as part of v1.

## 7. Observability and audit

Record security-sensitive and business-critical events, including authentication/role administration, product and price changes, purchasing/receiving, stock movements, decant production, discounts, order completion, payment changes, refunds, expense changes, and permission denials where appropriate.

Audit records should identify the actor, action, affected entity, timestamp, and relevant before/after values or structured change details. Audit history must not be editable by ordinary staff.

## 8. Delivery principles

- Build and test domain foundations before broad UI implementation.
- Implement database migrations and automated tests alongside each domain feature.
- Test permission enforcement at server and database boundaries.
- Keep business calculations deterministic and covered by tests.
- Do not implement a public storefront, payment gateway, courier API, multi-branch support, or AI recommendations in v1 unless separately approved.

## 9. Open implementation decisions

The following require technical validation during implementation and must not be guessed:
- Exact Drizzle/Postgres connection method and Supabase pooler mode suitable for Vercel runtime.
- RLS policy strategy for each table and the chosen server-side database access path.
- Whether any critical operations need PostgreSQL functions in addition to application transactions.
- Backup/restore plan and production operational limits for the selected Supabase plan.
