# Scentora OS — Software Architecture

**Status:** Approved modular-monolith direction. Database connection/RLS strategy remains conditional on O-013 proof.

## Stack
Next.js/React/TypeScript; App Router, Server Actions and Route Handlers; Supabase PostgreSQL/Auth/Storage; Drizzle ORM/Kit; Zod; Tailwind CSS/shadcn/ui; Vercel; GitHub. Verify exact package versions and runtime compatibility at implementation time.

## Product architecture
Internal Scentora by Zeus system first; future subscription SaaS for independent fragrance/decant businesses. One deployable modular monolith. No microservices for v1. Tenant isolation is foundational; billing/public onboarding deferred.

## Modules
Identity, organizations, access-control, audit, catalog, packaging, suppliers, purchasing, FX, inventory, production, customers, orders, sales/POS, payments, fulfillment, expenses, bundles, promotions and reporting. Each owns business rules, validation, repositories and tests. App Router handles presentation. Shared infrastructure supplies auth/tenant context, permissions, DB, audit, idempotency, storage, notifications and observability. Modules communicate via public service contracts; no private repository imports/circular dependencies.

## Suggested structure
```text
src/app/(auth)/
src/app/(dashboard)/
src/app/api/v1/
src/modules/{identity,organizations,access-control,audit,catalog,packaging,suppliers,purchasing,fx,inventory,production,customers,orders,sales,payments,fulfillment,expenses,bundles,promotions,reporting}/
src/components/
src/lib/{auth,tenant,db,validation,storage,observability}/
drizzle/{schema,migrations}/
tests/
supabase/tests/
docs/
```

## Request boundary
Validate input → authenticate → resolve active profile and tenant membership → authorize action/resource → validate tenant ownership/state → execute domain transaction → audit/idempotency → return minimal safe response. Never trust client actor, role, tenant, price, discount approval, payment status, stock balance, cost or state transition.

## Data/transaction principles
Postgres authoritative. NUMERIC for money/FX/ml, UTC timestamptz. Constraints/FKs/indexes enforce invariants. Critical operations (receipt, reservation, order revision, sale, cash session, production, adjustment, dispatch, payment/refund, supplier payment allocation) atomic, concurrency-safe and idempotent. Posted financial/inventory events append-only; corrections via reversal.

## Tenant architecture
Every tenant-owned record and associated file/report/cache/job is tenant-scoped. Cross-tenant references forbidden. See SAAS_MULTI_TENANCY.md.

## O-013 security proof
Direct Drizzle PostgreSQL connections do not automatically inherit Supabase Auth JWT/RLS context. Prove one exact pattern in isolated environment: user-context transaction-local identity/RLS; or restricted server-only runtime DB role with centralized authorization and database defense-in-depth; or carefully scoped hybrid functions. Test Vercel-compatible pooling/transaction semantics. Do not use postgres superuser or service_role as unrestricted routine app path. No pattern is approved until cross-tenant and denied-path tests pass. Do not modify existing scentora-os-dev without explicit approval.

## Frontend/integrations
Responsive desktop-first UI usable on mobile; accessible controls and loading/empty/error states. UI permissions are presentation only. Courier, messaging, payment and FX-reference workflows manual first; future integrations behind adapters with signature/replay/idempotency protections.

## Operations
Separate local, isolated preview/dev and production. Production uses separate Supabase project. Secrets server-only. Migrations reviewed/reproducible. Backups/restores tested before production. Preserve www.nexamint.tech and do not alter DNS without exact Owner approval.
