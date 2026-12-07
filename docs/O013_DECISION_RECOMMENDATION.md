# O-013 — Provisional Technical Recommendation

**Decision status:** OPEN — the isolated shared-Transaction-pooler/runtime-role, authenticated Data API/JWT, and repaired authenticated Vercel Preview lifecycle proofs passed. The Founder must still review the administrative-role membership observation and explicitly close O-013 before this becomes a production-approved application architecture. See `O013_POC_RESULTS.md`.

## Recommendation

Provisionally select the carefully scoped hybrid described in `O013_ARCHITECTURE_COMPARISON.md`:

1. Next.js server code is the primary authorization layer. It verifies the Supabase Auth session/token, confirms an active application profile and organization membership, resolves tenant-scoped RBAC, and authorizes the specific command before database access.
2. Drizzle uses `node-postgres` (`pg`) with a dedicated restricted, non-owner PostgreSQL runtime role. It has `NOBYPASSRLS`, no schema ownership, no DDL, no superuser/service-role authority, and only named grants needed by the command.
3. Each request uses an explicit transaction on one checked-out client: `BEGIN` → `SET LOCAL ROLE` → transaction-local context → membership assertion → parameterized Drizzle operation → `COMMIT` or `ROLLBACK`.
4. RLS and explicit grants protect all Supabase Data API-exposed objects. RLS is also defense in depth for the trusted direct path, but no document or implementation may claim that direct Drizzle queries automatically inherit a verified Supabase Auth identity.
5. For Vercel serverless Node.js workloads, use the shared Supabase Transaction pooler as the driver candidate. Limit per-instance `pg` pool size and validate it under actual preview load. Do not use named prepared statements in transaction mode.

## Why not user-context RLS as direct-Drizzle primary enforcement?

The local PoC models `SET LOCAL request.jwt.claims` because it is necessary to test state cleanup and policy behavior. But a direct PostgreSQL credential holder can set custom context values; setting a JWT-shaped value is not signature verification. Supabase's `auth.uid()`/JWT RLS model is appropriate when a request has been authenticated by the Supabase Data API/Auth path. It must not be assumed for native `pg` traffic. [Supabase RLS reference](https://supabase.com/docs/guides/database/postgres/row-level-security) [Supabase JWT guidance](https://supabase.com/docs/guides/auth/jwts)

## Required Founder / administrator actions before closure

1. Keep using the separate non-production PoC project only; `scentora-os-dev` remains untouched.
2. Keep administrator and restricted-runtime connection values in local/server secret management only. Never place either in Git, browser variables, logs, or prompts.
3. Treat the shared Transaction-pooler custom-login proof as passed only for the implemented `node-postgres` path: the role and connection behavior are recorded in `O013_POC_RESULTS.md`.
4. Retain the successful S-12 evidence only for the isolated PoC: its custom schema exposure, synthetic sessions, and RLS/grant result must not be generalized to another project without re-verification.
5. Review the completed S-15 evidence, including the repaired connection-acquisition behavior, before accepting the runtime approach for application tables.
6. Review the evidence, effective grants, RLS policies, migration/reset/cleanup behavior, administrative membership observation, and remaining threat model before an explicit Owner decision closes O-013.

## Secure runtime-adapter implementation specification — post-closure only

Do **not** implement the general application adapter while O-013 remains OPEN. The Founder has authorized one narrow exception: the Preview-only, read-only S-15 adapter and probe in `apps/web/src/modules/access/infrastructure/database/s15-preview-runtime.ts` and `apps/web/src/app/api/o013/s15/probe/route.ts`. It is pinned to the isolated PoC and must not be reused for application tables or business commands. After S-15 passes and the Founder closes O-013, introduce a separately reviewed server-only infrastructure adapter (for example, `apps/web/src/modules/access/infrastructure/database/runtime-gateway.ts`) that implements the existing `DatabaseGateway` contract. Its requirements are:

1. **Node-only and server-only.** Mark callers/routes `runtime = "nodejs"`; import `server-only`; keep `pg`, Drizzle, and the runtime URI outside client bundles. Reject Edge runtime use. Construct one small module-level `pg.Pool` per runtime instance (`max: 2` pending measured revision), use the reviewed Supabase CA and `rejectUnauthorized: true`, and never use named server-side prepared statements.
2. **Restricted credential only.** The Vercel server variable must authenticate as the dedicated non-owner LOGIN role. It must use the shared Transaction pooler on port 6543 and receive no direct business-table grants. Never accept `postgres`, a service role, the NOLOGIN runtime role, a development/production mismatch, or an arbitrary connection string as a request parameter.
3. **Verified context only.** A server command first verifies Supabase Auth, resolves active application profile/membership, resolves combined RBAC and explicit DENY, authorizes the exact command, and constructs `TrustedDatabaseContext`. Request body user IDs, organization IDs, role names, table names, and permission decisions can never populate the context directly.
4. **One checked-out transaction.** On a single checked-out client: `BEGIN`; `SET LOCAL ROLE` to the restricted NOLOGIN runtime role; set transaction-local actor/organization context; execute the membership assertion; create a Drizzle transaction bound to that same client; perform parameterized, narrowly scoped work; `COMMIT`. On every error: `ROLLBACK`, then release. If rollback/connection state cannot be trusted, destroy rather than reuse the client. The adapter must not rely on session state surviving a query, function, or request.
5. **Defense in depth, not a false identity claim.** The server authorization boundary is primary for direct Drizzle operations. The custom transaction settings support scoped RLS and cleanup, but do not cryptographically transform the database credential into an end-user identity. Supabase Data API RLS remains separately proven only for exposed objects and real JWT requests.
6. **Observability without secrets.** Emit a request ID, safe transaction outcome, role/context-cleanup result, and deployment environment in structured logs; never emit SQL, database URLs, access tokens, passwords, or raw rows. Add an audited domain-level event only after the approved audit adapter is available.
7. **Acceptance tests.** Unit-test invalid context refusal and mandatory rollback. In a disposable local cluster, test direct-login denial, role attributes, A/B isolation, inactive membership, cross-tenant mutation denial, atomic rollback, and pool reuse. In isolated Supabase and Vercel Preview, repeat S-12 through S-15. No application table may be exposed through Data API or used by the adapter merely because the PoC schema passed; grants and policies must be designed per table.

## S-15 status and closure boundary

The fail-closed Preview route and its restricted, read-only PoC adapter were implemented and tested only in the separate `scentora-os-o013-preview` project. The final repaired three-user external lifecycle verified the required authenticated concurrency, tenant-isolation, rollback, cleanup, connection reuse, and replacement-Preview assertions. Its evidence remains isolated to `scentora-os-poc` and the dedicated Preview project. It does not authorize use of the PoC adapter, roles, credentials, schema, or settings for the application. O-013 remains OPEN solely for Founder review and explicit closure. Vercel scopes variables per environment and applies changes only to subsequent deployments. [Vercel environments](https://vercel.com/docs/deployments/environments) [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables) [Vercel environment-variable scopes](https://vercel.com/docs/environment-variables)

The isolated Preview project must have exactly these application values: `NEXT_PUBLIC_SUPABASE_URL` and publishable key for `ealodyrihetjeolwfwgz`; `O013_S15_ENABLED=true`; `O013_S15_PROBE_SECRET`; `O013_S15_RUNTIME_DATABASE_URL` for `scentora_o013_app.ealodyrihetjeolwfwgz` through port `6543`; the Supabase CA PEM in `O013_S15_RUNTIME_DATABASE_CA_CERTIFICATE`; and `O013_S15_RUNTIME_PROJECT_REF=ealodyrihetjeolwfwgz`. Do not set `DATABASE_URL`, `POC_ADMIN_DATABASE_URL`, a `postgres` URI, a service-role key, or any `scentora-os-dev`/production credential for this test. `VERCEL_ENV` and `VERCEL_DEPLOYMENT_ID` must be supplied by Vercel, not manually faked.

## Non-results

- No production/development project, production `scentora-os` deployment, or application migration was modified. The isolated PoC alone received the reviewed incremental Data API-policy migration. One failed deployment targeted the isolated Vercel project's Production environment before its framework configuration was corrected; it never became Ready and had no Production-scoped PoC credentials.
- No service-role or `postgres` runtime path is recommended.
- Shared-pooler/custom-runtime-login and Data API/JWT proofs passed only on the isolated PoC. No claim is made that the Vercel lifecycle has passed, or that either PoC result automatically applies to another environment.
- This recommendation does not resolve permission grants, role definitions, retention, costing, approval thresholds, or any other OPEN business decision.
