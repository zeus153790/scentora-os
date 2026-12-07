# O-013 — Database Access Architecture Comparison

**Status:** Technical comparison for an isolated proof of concept. The shared-Transaction-pooler/runtime-role and authenticated Data API/JWT portions now have isolated external evidence; Vercel-preview proof remains OPEN. This document recommends no business-policy change. See `O013_POC_RESULTS.md`.

## Non-negotiable context

Scentora is tenant-ready from the first schema. Next.js must authenticate the caller, verify active organization membership, resolve RBAC, and authorize the domain operation on the server. A direct Drizzle/PostgreSQL connection does not automatically receive the caller's Supabase Auth JWT or Data API RLS context.

For Vercel Node.js serverless workloads, Supabase currently recommends its shared Transaction pooler for Postgres-client drivers; the shared transaction pooler does not support server-side prepared statements. [Supabase connection guidance](https://supabase.com/docs/guides/database/connecting-to-postgres) [Supabase serverless-driver guidance](https://supabase.com/docs/guides/database/connecting-to-postgres/serverless-drivers)

## A. Restricted server-only runtime role; server authorization primary

**Pattern.** The Next.js server verifies the Supabase user, active profile and membership, then makes a parameterized Drizzle call using a dedicated, non-owner, `NOBYPASSRLS` PostgreSQL runtime role. The role receives only schema/table/function grants required by the approved operation. Data API-exposed tables also have RLS.

**Strengths**

- Matches the approved modular-monolith server boundary and keeps authorization logic testable in one place.
- Works with Drizzle + `node-postgres` (`pg`) in the Node.js runtime and a shared Transaction pooler.
- Limits blast radius versus `postgres`, service-role, or arbitrary SQL access.
- Keeps Supabase Data API RLS and direct database access distinct instead of making a false identity-propagation claim.

**Risks / limits**

- A stolen runtime database credential is a server-boundary compromise; it is not transformed into an end-user credential by RLS.
- The database cannot infer business permissions from a role name. Application authorization, grants, constraints, transactions, and audit controls remain necessary.
- Need a real proof of custom-role/pooler login behavior in a dedicated Supabase project.

## B. User-context Drizzle transactions with RLS as primary enforcement

**Pattern.** For every direct Postgres transaction, set user JWT claims and tenant context, then make RLS the primary authorization mechanism.

**Strengths**

- One policy model can cover Data API and user-scoped database operations if identity propagation is designed and tested correctly.
- RLS makes forgotten tenant predicates less likely to expose cross-tenant rows.

**Risks / limits**

- Direct `pg` does not verify or propagate a Supabase Auth JWT by itself. The app would have to verify it and set transaction-local context deliberately.
- PostgreSQL custom GUC/JWT-shaped context is not cryptographic proof to a holder of a native database credential. A credential holder can set syntactically valid context values unless a separate trusted mechanism constrains it.
- Transaction pooling requires every context-setting statement to be transaction-local and every query to stay in the same explicit transaction. Session state, named prepared statements, and role changes must not leak.
- This is higher operational complexity for little v1 benefit while role grants, membership and permissions are still being designed.

## C. Carefully scoped hybrid — recommended provisionally

**Pattern.** Use A as the primary security boundary. Add B's `SET LOCAL` context and RLS policies as defense in depth for the trusted Drizzle path; reserve user-JWT RLS assertions for Supabase Data API paths where Supabase has authenticated the request. Never describe the direct path as user-RLS protected unless an explicit identity-transport proof has passed.

**Why it is the safest practical v1 candidate**

- It satisfies the approved direction: centralized Next.js authorization, a dedicated restricted runtime role, and RLS/grants for exposed Supabase objects.
- It preserves the option to add verified end-user RLS transactions later without prematurely treating a direct connection as an authenticated user session.
- It contains transaction-pooler risk through `BEGIN`, `SET LOCAL ROLE`, `set_config(..., true)`, work, then `COMMIT`/`ROLLBACK` on the same checked-out `pg` client.
- It makes the security boundary explicit: server-only credentials are sensitive infrastructure credentials, not browser or user credentials.

## Driver and pooler candidate

Preferred candidate pending proof: Drizzle's `node-postgres` adapter with a small `pg.Pool`, running in the **Node.js** runtime and connecting to Supabase's **shared Transaction pooler** (port 6543) for Vercel serverless traffic. Vercel documents module/global connection pools and its pool lifecycle support for `pg`; final integration must be measured in the eventual application runtime. [Vercel connection-pooling guidance](https://vercel.com/kb/guide/connection-pooling-with-functions)

The proof deliberately avoids named server-side prepared statements. Postgres.js is not the preferred fallback: Supabase documents that its transaction-pooler combination can hang queries or return mismatched rows due to pipelining, and that simply disabling prepared statements is not a complete remedy. [Supabase Postgres.js guidance](https://supabase.com/docs/guides/database/postgres-js)

## Required proof boundary

The isolated PoC must pass the tests in `O013_SECURITY_TEST_MATRIX.md` against an actual dedicated Supabase pooler before this recommendation becomes an approved implementation decision. It is not permission to use a production or existing development project.
