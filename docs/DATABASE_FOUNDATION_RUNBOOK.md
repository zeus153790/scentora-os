# Scentora OS — Database Foundation Runbook

**Status:** Phase 2 catalogue-foundation implementation record, 7 December 2026. This runbook describes committed migration artifacts and local validation. It does not authorize a remote migration or close O-013.

## Scope implemented

The foundation migrations define the `app` schema and tenant/access entities: `profiles` linked to `auth.users`; `organizations` and `organization_memberships`; tenant-scoped `roles`, `user_roles`, `role_permissions`, and `user_permission_overrides`; global stable-key `permissions`; append-only `audit_logs`; and tenant/actor-scoped `idempotency_keys`.

All IDs are UUIDs. Tenant-dependent relationships use organization-aware foreign keys, including composite foreign keys from assignments and idempotency records back to the applicable organization membership. The migration enforces audit append-only behavior, immutable role-assignment identity, and last-active-Owner protection.

No role-to-permission default grants, users, organizations, or business records are seeded. The Owner bootstrap application service creates the first organization, profile, active membership, `owner` role assignment, and audit event in one transaction, but it has no HTTP route and no database adapter yet.

The catalogue migration `0002_catalog_foundation.sql` adds tenant-scoped `brands`, editable `catalog_categories`, `fragrances`, many-to-many fragrance/category links, `product_variants`, and append-only `product_prices`. It enforces organization-aware foreign keys and tenant-local uniqueness, preserves archived records, enforces the four approved decant volumes (2, 5, 10, and 30 ML), distinguishes retail/tester/decant variants, and prevents price-history updates/deletes at the database boundary. It records MMK price-history rows without defining a pricing, margin, costing, or rounding policy. Catalogue tables have forced RLS and no `anon` or `authenticated` grants; they are not exposed through the Data API.

The catalogue application service validates untrusted command input, checks explicit catalogue permission keys, and performs persistence/audit operations through one supplied transaction. The local-only application runtime supplies that transaction after server-side Supabase Auth verification, database membership resolution, `SET LOCAL ROLE scentora_app_runtime`, and transaction-local actor/organization context. The service itself never opens a pool or accepts tenant/actor input from the browser.

`0003_local_application_runtime.sql` is restricted to the isolated loopback application database described below. It creates the NOLOGIN `scentora_app_runtime` database role and the NOINHERIT, non-superuser `scentora_app_login` login role. The login role has no direct `app` object grants; it may `SET LOCAL ROLE` into the runtime role inside an explicit transaction. The migration revokes `PUBLIC` execute permission from security-definer helpers, blocks `PUBLIC` schema creation in this isolated database, applies forced RLS policies for runtime catalogue access, and provides a one-time first-Owner bootstrap function. It does not configure a password, remote pooler, Supabase project, Vercel environment, or production runtime.

The browser workflow at `/app/catalogue` uses server actions for brand/category/fragrance/variant creation and editing, archival, and append-only MMK price additions. It requires an authenticated session, an active tenant membership, explicit catalogue permissions, and the restricted local runtime. It has no demo records and never falls back to the O-013 PoC database. `/setup` is a separately authenticated, one-time local first-Owner flow guarded by a server-only token held only in ignored `.env.local`.

## RLS and privilege boundary

Every foundation table has RLS enabled and forced. `PUBLIC` and `anon` receive no access. `authenticated` has only `USAGE` on the `app` schema and read-only access to its own active profile, active membership, and organizations for which it has an active membership. RLS implements those row checks using `auth.uid()`.

No authenticated Data API write grant exists for foundation tables. Access-control tables, audit logs, and idempotency records have no Data API grant. The application must authorize sensitive work server-side; UI visibility is never a permission boundary.

The local-only `0003_local_application_runtime.sql` migration creates a restricted direct PostgreSQL login/runtime path for the loopback development database only. It makes the runtime context explicit with `SET LOCAL`; direct PostgreSQL access does not inherit a Supabase Auth JWT. This local path is isolated from the O-013 PoC and from Supabase-hosted application environments. The isolated O-013 PoC has verified the restricted role, pooler behavior, context cleanup, Data API JWT/RLS behavior, grants, tenant isolation, and S-15 Preview lifecycle. O-013 remains OPEN until the Founder reviews the evidence and explicitly closes the decision; its isolated PoC result does not authorize reuse as a Supabase-hosted/Vercel application runtime adapter.

The `app` schema must not be added to Supabase's exposed Data API schemas merely because the isolated PoC's authenticated Data API/JWT verification passed. The PoC result does not verify this application's schema, grants, or policies in any other environment; each exposed object needs its own review and evidence.

## Local validation

From `apps/web`, `npm run test:database` creates a new PostgreSQL cluster under the operating system temporary directory, creates a minimal local `auth.users`/`auth.uid()` fixture, applies the Drizzle migrations from `supabase/migrations`, runs the access integration suite, stops PostgreSQL, and removes the temporary directory. It never reads a Supabase URL or database password and never reaches a remote database.

The tested controls include tenant A/B read isolation, denied writes, anonymous denial, revoked membership denial, denied role-administration access, composite tenant foreign keys, last-Owner protection, append-only audit history, and transaction rollback. Catalogue-specific local coverage proves launch decant-size rejection, organization-aware brand/fragrance/variant relationships, tenant-local SKU uniqueness, archival history retention, default-deny authenticated access, and one transaction containing catalogue command persistence plus its audit events. The local runtime suite additionally proves no direct login access to `app` tables, no `PUBLIC` access to security-definer helpers, runtime RLS isolation, and cleared actor/organization context after transaction reuse.

## Commands

```bash
cd apps/web
npm install
npm run check
npm run build
npm run test:database
```

### Isolated local browser environment

The browser workflow requires a new isolated Supabase Auth project and a loopback PostgreSQL database. It must not use `scentora-os-dev` or `scentora-os-poc`, their credentials, or their data.

1. In a new isolated Supabase project, create the intended initial Owner as a confirmed staff user through the dashboard. Keep public signup disabled; no application signup flow is provided.
2. Place only that new project's URL and publishable key in the local process environment as `SCENTORA_LOCAL_SUPABASE_URL` and `SCENTORA_LOCAL_SUPABASE_PUBLISHABLE_KEY`.
3. From `apps/web`, run `npm run app:local:setup -- --confirm-local-only`. The script accepts only a new `https://<ref>.supabase.co` URL, explicitly rejects the known development/PoC refs, creates `scentora_app_local` on loopback, runs the local fixture/migrations, provisions the restricted login password, and writes ignored `apps/web/.env.local` without printing secrets.
4. From `apps/web`, run `npm run dev`, sign in using the authenticated staff account, then open `/setup` once to create the initial organization and Owner. The setup code is read locally from `apps/web/.env.local`; it is never committed or stored in the database.

The setup script is deliberately opt-in and cannot target a remote PostgreSQL host. It does not create Supabase users, change Auth settings, deploy, or touch Vercel.

Generate a new migration after an approved schema change. This command needs a syntactically valid `DATABASE_URL` but does not apply a migration:

```bash
cd apps/web && DATABASE_URL='postgresql://local-user@127.0.0.1:5432/scentora_local' npm run db:generate
```

Apply migrations only to an explicitly approved local or isolated non-production target:

```bash
cd apps/web && DATABASE_URL='postgresql://local-user@127.0.0.1:5432/scentora_local' npm run db:migrate
```

Never point the migration command at production. Do not modify `scentora-os-dev` without explicit Owner approval.

## Remote prerequisites and blockers

Before any non-local migration or Owner bootstrap:

1. Review the recorded isolated O-013 Data API/JWT, restricted-role, pooler, grant, transaction-local-context, and cleanup evidence; do not generalize it to this application's `app` schema.
2. Founder review and explicit closure of O-013 remain required before a Supabase-hosted/Vercel application runtime adapter is introduced. The local loopback runtime described above is not a substitute for that decision, and the completed S-15 evidence does not authorize reuse of PoC credentials or remote adapter configuration for application tables.
3. Configure Supabase Auth staff invitation/recovery and MFA decisions under O-012; do not enable public signup.
4. Use a verified Auth user ID through a server-only, audited bootstrap adapter. Do not create an unauthenticated bootstrap endpoint or use a shared secret in browser code.
5. Review the migration against the intended target and take the environment-appropriate backup/rollback steps required by O-016 before applying it.

These items are implementation blockers for a functional remote application, not evidence of migration failure. Local catalogue-schema and domain development may continue without them.
