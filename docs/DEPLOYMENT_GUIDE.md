# Scentora OS — Deployment Guide

## Environments
Local synthetic-data environment; isolated proof/preview environment; existing `scentora-os-dev` (not assumed disposable); separate production Supabase project. Vercel previews use non-production credentials/data. Never point preview to production.

## Secrets
Database URLs, Supabase secret keys, auth/provider tokens are server-only. Never use privileged secrets in NEXT_PUBLIC/browser or commit them. Validate env vars without printing values. Separate credentials per environment; least-privilege runtime role; rotate exposed secrets.

## Database changes
Drizzle schema/migrations version-controlled. Review generated SQL. Apply first to isolated DB and run tests. Use expand/migrate/contract for risky changes. Backup before production migration. Destructive changes need impact analysis, recovery plan and Owner approval. No undocumented manual schema edits.

## Deployment
Review commit/checks; verify target environment; migrate isolated DB; run unit/integration/RLS/security/E2E; deploy preview; verify critical workflows; Owner reviews; production deploy only after release gate and explicit approval.

## Existing infrastructure safety
Do not write SQL, create roles/tables, run migrations or connection tests against existing `scentora-os-dev` for a POC without explicit approval. Supabase free branching is not assumed available. A separate free project may be considered after plan/feature verification and Owner approval. Production must be separate. Preserve www.nexamint.tech; no DNS/redirect changes without explicit approval. App domain scentora.nexamint.tech.

## Backup/recovery
O-016 remains open: define frequency, RPO, RTO, retention, encryption, access separation and Storage object backup coverage. Database backup does not imply Storage backup. Restore rehearsal into isolated project required before production. Do not claim recoverability until verified.

## Rollback
Prefer application rollback with backward-compatible schema. DB rollback may be unsafe; use forward fix or restore plan for destructive/data migrations. Each migration documents compatibility, rollback/forward recovery and data-loss risk.

## Incident response
Contain access; revoke sessions/rotate credentials; preserve evidence; identify affected tenants/data; notify Owner; restore safely; document impact/corrections. Define contacts/severity/deadlines before public SaaS.

## Release checklist
Target confirmed; secrets isolated; migration reviewed/tested; tenant/RLS tests pass; auth/RBAC/approvals pass; stock/payment/idempotency/concurrency pass; backup/restore evidence; logs/monitoring; Owner acceptance and explicit production deployment approval.
