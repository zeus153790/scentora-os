# Scentora OS — Database Foundation Runbook

**Status:** Phase 2 foundation implementation record, 30 November 2026. This runbook describes committed migration artifacts and local validation. It does not authorize a remote migration or close O-013.

## Scope implemented

The foundation migrations define the `app` schema and tenant/access entities: `profiles` linked to `auth.users`; `organizations` and `organization_memberships`; tenant-scoped `roles`, `user_roles`, `role_permissions`, and `user_permission_overrides`; global stable-key `permissions`; append-only `audit_logs`; and tenant/actor-scoped `idempotency_keys`.

All IDs are UUIDs. Tenant-dependent relationships use organization-aware foreign keys, including composite foreign keys from assignments and idempotency records back to the applicable organization membership. The migration enforces audit append-only behavior, immutable role-assignment identity, and last-active-Owner protection.

No role-to-permission default grants, users, organizations, or business records are seeded. The Owner bootstrap application service creates the first organization, profile, active membership, `owner` role assignment, and audit event in one transaction, but it has no HTTP route and no database adapter yet.

## RLS and privilege boundary

Every foundation table has RLS enabled and forced. `PUBLIC` and `anon` receive no access. `authenticated` has only `USAGE` on the `app` schema and read-only access to its own active profile, active membership, and organizations for which it has an active membership. RLS implements those row checks using `auth.uid()`.

No authenticated Data API write grant exists for foundation tables. Access-control tables, audit logs, and idempotency records have no Data API grant. The application must authorize sensitive work server-side; UI visibility is never a permission boundary.

No direct Drizzle runtime login, runtime table grant, or runtime context-setting path is created by these migrations. This is intentional: direct PostgreSQL access does not inherit a Supabase Auth JWT. O-013 remains OPEN until the non-production proof verifies the restricted role, pooler behavior, context cleanup, Data API JWT/RLS behavior, grants, and tenant-isolation tests.

The `app` schema must not be added to Supabase's exposed Data API schemas until that authenticated Data API/JWT verification is complete and reviewed. The RLS policies are prepared for that proof; they are not evidence that the remote Data API configuration has been verified.

## Local validation

`npm run test:database` creates a new PostgreSQL cluster under the operating system temporary directory, creates a minimal local `auth.users`/`auth.uid()` fixture, applies the Drizzle migrations, runs the access integration suite, stops PostgreSQL, and removes the temporary directory. It never reads a Supabase URL or database password and never reaches a remote database.

The tested controls include tenant A/B read isolation, denied writes, anonymous denial, revoked membership denial, denied role-administration access, composite tenant foreign keys, last-Owner protection, append-only audit history, and transaction rollback.

## Commands

```bash
npm install
npm run check
npm run build
npm run test:database
```

Generate a new migration after an approved schema change. This command needs a syntactically valid `DATABASE_URL` but does not apply a migration:

```bash
DATABASE_URL='postgresql://local-user@127.0.0.1:5432/scentora_local' npm run db:generate
```

Apply migrations only to an explicitly approved local or isolated non-production target:

```bash
DATABASE_URL='postgresql://local-user@127.0.0.1:5432/scentora_local' npm run db:migrate
```

Never point the migration command at production. Do not modify `scentora-os-dev` without explicit Owner approval.

## Remote prerequisites and blockers

Before any non-local migration or Owner bootstrap:

1. Finish and record O-013's authenticated Supabase Data API/JWT proof on the dedicated non-production project.
2. Confirm the exact restricted runtime role, pooler connection, grants, transaction-local context behavior, and cleanup tests.
3. Configure Supabase Auth staff invitation/recovery and MFA decisions under O-012; do not enable public signup.
4. Use a verified Auth user ID through a server-only, audited bootstrap adapter. Do not create an unauthenticated bootstrap endpoint or use a shared secret in browser code.
5. Review the migration against the intended target and take the environment-appropriate backup/rollback steps required by O-016 before applying it.

These items are implementation blockers for a functional remote application, not evidence of migration failure.
