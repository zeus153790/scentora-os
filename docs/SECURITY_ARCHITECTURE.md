# Scentora OS — Security Architecture

**Status:** Strong baseline approved; production readiness conditional on O-013 proof and release gates.

## Objectives and trust boundaries
Protect tenant confidentiality, money/stock integrity, staff identities, customer privacy, audit and availability. Browser/request payloads are untrusted. Next.js server is trusted only after authentication, tenant resolution, authorization and validation. Supabase Auth provides identity, not complete business authorization. PostgreSQL is authoritative. Storage has separate object policies. Providers/webhooks are untrusted until verified. Platform support is a separate future trust boundary.

## Authentication
Individual staff accounts; no shared logins. Supabase Auth owns credentials. Owner-controlled invitations; no public staff signup. Check active profile and active tenant membership on protected requests. MFA optional initially; design future role enforcement and encourage Owner/Admin enrollment. O-012 defines enrollment/recovery, lost-device, factor reset, session revocation and invitation lifecycle. Secure cookies, CSRF protection, login/recovery rate limits and safe errors. Deactivation denies existing sessions promptly.

## Authorization and tenant isolation
Tenant-scoped RBAC; role grants union; DENY wins; default deny; no self-escalation. Server checks every protected operation and object ID. Every table, join, file, report, export, cache, background job and webhook is tenant-scoped. Cross-tenant FK prohibited. RLS defense-in-depth for exposed tables; grants and policies reviewed together. Drizzle direct connection does not automatically inherit Supabase JWT; O-013 must prove exact model. No routine postgres/service_role unrestricted path.

## Database/application controls
Separate migration/admin credential from least-privilege runtime. No secrets in browser, NEXT_PUBLIC, Git or logs. No arbitrary SQL/dynamic identifiers from user input. Zod plus DB constraints. Recalculate prices, discounts, balances, FX and stock on server. Transactions/locks for contested operations; idempotency for retries. Posted financial/inventory history immutable. Safe errors; no stack/DB detail to client.

## Data protection
Collect minimum customer data. Restrict customer contacts, addresses, conversations and histories. Accountant uses aggregate accounting views, not unrestricted business intelligence. HTTPS; verify encryption/backup configuration. Private storage for invoices, payment evidence and complaint photos; object-level authorization and short-lived signed URLs. Minimize/redact logs. Retention/anonymization O-015 and backup O-016 remain open.

## Web/API security
Secure headers/CSP, output encoding, CSRF protection, rate limits, safe file upload allowlists/size/signature checks, random object keys, private buckets, webhook signatures/timestamps/replay protection/idempotency, SSRF/redirect safeguards, dependency/secret scanning.

## Audit/monitoring
Audit account/role changes, price/catalog changes, receipt/FX, inventory, production, orders/revisions/reservations, shipment, payment verification/refunds/replacements, cash close, exports and sensitive reads. Include actor, tenant, target, timestamp, outcome, reason, approval and safe before/after. Ordinary runtime cannot alter audit. Monitor repeated denials, tenant escape attempts, unusual exports, duplicate payments, failed login, suspicious transactions and concurrency conflicts.

## Operations
Separate local/isolated/dev/production secrets and databases. MFA provider accounts, least privilege, reviewed migrations, backup restore, incident response. No real customer/payment data in POC. Production release requires explicit Owner approval.

## Security acceptance
Test auth/session, RBAC, tenant isolation, IDOR, RLS/grants, SQLi, XSS/CSRF, uploads/storage, rate limits, duplicate/idempotency, concurrency, audit tampering, export scopes and backup restore. Lint/build alone is not security evidence.
