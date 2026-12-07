# O-013 — Isolated Database Security Proof of Concept

This directory is a standalone security proof, not Scentora application code. It uses synthetic tenant data only and has no imports from future business modules. The reviewed SQL migration is executed by a guarded TypeScript script; Drizzle Kit generation is deliberately deferred to the approved Phase 1 migration workflow.

## What it tests

- A minimal `o013_poc` schema with organizations A/B, active/inactive memberships, tenant records, and tenant-scoped audit entries.
- RLS `SELECT`/`INSERT`/`UPDATE`/`DELETE` restrictions for a no-`BYPASSRLS` runtime role.
- A `node-postgres` (`pg`) pool with Drizzle queries.
- A transaction-local `SET LOCAL ROLE`, JWT-shaped claim, and organization context for every server request.
- Active membership checks, rollback, audit attribution, concurrent requests, and connection reuse.
- The critical limitation of a direct database credential: a holder can set a syntactically valid custom context. Therefore the server must verify Supabase Auth identity and membership before opening the transaction. Direct Drizzle is never claimed to inherit Auth identity automatically.

## Safety model

The scripts refuse arbitrary targets. Mutation is allowed only when `POC_ALLOW_DATABASE_MUTATION=true` and the administrator target is either:

- a local database named exactly `scentora_o013_poc`; or
- a direct or Session-pooler URI that matches the explicitly supplied `POC_REMOTE_POC_PROJECT_REF`.

For a remote Session/Transaction pooler URI, the username must also end in `.<POC_REMOTE_POC_PROJECT_REF>`; runtime traffic must use the Transaction pooler (port 6543), while administrator migration traffic permits only the matching direct or Session-pooler target. The Data API URL must be the root `https://<POC_REMOTE_POC_PROJECT_REF>.supabase.co` URL, with no path, query, or fragment. The ref cannot be the literal `scentora-os-dev`. That guard is defense in depth, not complete project verification. Human review must still confirm that the remote ref is a dedicated non-production O-013 project, never production.

No secret is stored in this directory. `.env` is ignored by the repository-wide `.gitignore`; only `.env.example` is committed.

## Local setup and test commands

Requirements: Node 20–25, npm, PostgreSQL 16+, and a local PostgreSQL administrator credential capable of creating the isolated database and no-login proof roles. The administrator credential remains in local `.env` only.

```sh
cd verification/o013-database-security
npm install
cp .env.example .env
# Set POC_ADMIN_DATABASE_URL to the local `scentora_o013_poc` database,
# then set POC_ALLOW_DATABASE_MUTATION=true.
npm run poc:provision-local
npm run poc:migrate
npm run test:integration
```

`npm run test` always runs the target-guard unit tests. The reset-capable database integration suite is skipped unless `POC_RUN_LOCAL_INTEGRATION_TESTS=true`, the mutation guard is set, and the administrator URL targets local `scentora_o013_poc`. It cannot reset a remote PoC database.

To remove the local test database after review:

```sh
POC_ALLOW_DATABASE_MUTATION=true POC_ALLOW_DESTRUCTIVE_CLEANUP=true npm run poc:cleanup-local
```

That command only accepts a local database named `scentora_o013_poc`; it also removes only the two explicitly named no-login PoC roles. It does not delete any Supabase object.

## Isolated Supabase pooler verification (Founder-admin action)

Do this only in a separately approved non-production Supabase project. Do not use `scentora-os-dev`.

1. Create or nominate a dedicated isolated PoC project and record its ref locally as `POC_REMOTE_POC_PROJECT_REF`.
2. For a confirmed empty remote PoC only, set `POC_ALLOW_FRESH_REMOTE_MIGRATION=true` locally and apply `migrations/0001_o013_security_poc.sql`. It creates only the `o013_poc` schema and no-login roles. Do not rerun it against an already-provisioned PoC; use a reviewed incremental migration such as `0003_o013_data_api_policy.sql` instead.
3. The migration creates a server-only `scentora_o013_app` login role with no direct object grants and controlled `SET` membership in `scentora_o013_runtime`. Provision its password outside Git, in local secret management or a server secret store. Confirm custom-login compatibility with the shared transaction pooler before treating it as the runtime credential.
4. Set `POC_RUNTIME_DATABASE_URL` to the Transaction pooler URI (shared pooler, port 6543) using the dashboard's documented pooler username format ending in `.<project-ref>`, set `POC_ALLOW_REMOTE_POOLER_TEST=true`, and run `npm run poc:pooler-smoke` from a secure server/local environment.
5. Explicitly expose only the `o013_poc` schema to the Data API in the dedicated PoC project. Then either create three verified **synthetic** Supabase Auth users and retain their access tokens only in local secret management before `npm run poc:data-api-smoke`, or temporarily disable email confirmation in the synthetic-only PoC and run `POC_ALLOW_SYNTHETIC_AUTH_FIXTURES=true npm run poc:verify-data-api-jwt`. The latter creates users with generated IDs, binds those verified IDs to the PoC memberships, and never writes or prints tokens. The migration grants this Data API role `SELECT` only; it never grants application writes.
6. Run `npm run test:integration` only with a separately managed **local** isolated admin URI and `POC_RUN_LOCAL_INTEGRATION_TESTS=true`. Native `pg` context tests do not prove Data API JWT verification.
7. Record command output, pooler host/mode, driver version, effective role/grants, RLS outcomes, and cleanup evidence in `docs/O013_POC_RESULTS.md`.

The transaction pooler does not support server-side prepared statements. This PoC deliberately does not use named prepared statements. Do not substitute `postgres.js` by only disabling prepared statements: current Supabase guidance documents a transaction-pooler pipelining caveat for that driver.

## Production-design boundary

The recommended v1 pattern is a carefully scoped hybrid:

1. Next.js server code verifies the Supabase access token, resolves active membership and RBAC, and chooses a tenant.
2. The server opens a `pg` transaction, switches to a restricted non-owner role with `SET LOCAL ROLE`, and sets request context with `set_config(..., true)` only after verification.
3. Drizzle performs parameterized, narrowly scoped operations inside that transaction.
4. RLS and explicit grants protect Data API-exposed objects and provide defense in depth. A direct `pg` connection is not treated as a user-authenticated Supabase Data API request.

Do not use the service-role key or `postgres` as the routine application runtime credential. Do not expose the runtime connection string or any privileged key to browser code.
