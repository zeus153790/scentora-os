# Scentora OS — SaaS and Multi-Tenancy Architecture

**Approved direction:** internal Scentora deployment first; future monthly subscription SaaS for independent decant sellers and fragrance shops. Public onboarding, billing and plan enforcement are deferred. Tenant isolation is foundational now.

## Concepts
Platform = Scentora OS service. Tenant/organization = independent business. Member = user with tenant membership. Workspace = selected tenant context. Platform operator = SaaS staff, separate from tenant Owner. Subscription/plan/entitlement = future commercial access model, not a business role.

## Initial isolation model
Shared PostgreSQL database/schema with organization_id on tenant-owned rows, tenant-scoped uniqueness and indexes, composite foreign keys where practical, server-side membership/authorization, and RLS defense-in-depth for exposed Data API tables. O-013 must prove the exact Drizzle/runtime DB connection and RLS/grant behavior before selection is final.

Every read/write/join/nested resource/export/file/report/cache/job/webhook uses verified tenant context. Knowing a UUID never grants access. Cross-tenant references are rejected.

## Organization model
Conceptual entities: organizations; organization_members; tenant-scoped roles/role_permissions/user_roles/overrides; organization_settings; locations. Bootstrap one Scentora by Zeus organization and Owner membership. A future Auth user may belong to multiple organizations. Public signup disabled at launch.

## Tenant context
Server authenticates user, loads selected organization, verifies active membership, resolves tenant roles/permissions, binds immutable context to command and verifies every resource belongs to tenant. Client may request workspace switch but cannot assert membership. Never trust tenant ID from URL/header/form/JWT user_metadata/local storage alone. Missing/ambiguous context denies.

## Database controls
organization_id NOT NULL on tenant-owned tables; tenant-local unique constraints include it; composite FKs prevent cross-tenant relationships; tenant filter leads indexes. Grants and RLS configured together. RLS tests cover SELECT/INSERT/UPDATE/DELETE allow and deny. Direct Drizzle connections do not automatically inherit Auth JWT identity. No routine unrestricted service_role/postgres bypass path.

## Files, exports and jobs
Storage private by default; object path naming is not authorization. Verify tenant and object ownership; signed URLs short-lived. Exports store tenant, actor, filters, row count, file ref and expiry; reauthorize download. Background jobs revalidate tenant status and record ownership; retries idempotent. Tenant included in cache keys/search filters. Audit events carry tenant/actor and minimize sensitive payloads.

## Platform support
Future support access is explicit, purpose-limited, time-limited, approved, tenant-scoped and audited. Platform staff are not tenant Administrators. No invisible impersonation.

## Deferred SaaS features
Signup, onboarding, plans, trials, recurring billing, billing provider/webhooks, entitlements, usage metering, suspension, cancellation, export/deletion and platform console. No pricing, trial duration, free tier, limits, billing provider or retention policy is approved. Subscription state never replaces tenant isolation.

## Required tests
Tenant A cannot access B by guessed ID, join, nested API, file, report, export, cache or job. Cross-tenant FKs fail. Membership revocation takes effect promptly. Multi-tenant member sees selected workspace only. Client cannot override tenant. Storage policies independently enforced. Platform support denied by default and audited when explicitly granted.
