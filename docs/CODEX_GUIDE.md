# Scentora OS — Codex Implementation Guide

## Roles
Founder/Owner owns product/business/accounting decisions, priorities and release approval. ChatGPT plans/specifies/reviews. Codex inspects repository, implements approved tasks, tests and reports. Repository docs/code are the shared record.

## Mandatory reading
Founder Context, README, Decisions Log, Product Requirements, Architecture, SaaS Multi-Tenancy, RBAC, Security, Implementation Plan, Testing Strategy and relevant module/workflow/database/costing/approval docs. Inspect current branch/worktree/code; do not rely only on chat summaries.

## Authority and stop conditions
Latest Owner approval > Decisions Log > product/workflow/module specs > technical specs > implementation plan/guide > context/history > assumptions. Stop on conflict or OPEN rule affecting money, stock, permissions, privacy, irreversible data or tenant security. Never invent prices, margins, tax, cost allocation, thresholds, expense approval, retention, billing or accounting treatment. Stop before paid services, production/DNS changes, destructive migration or external integration.

## Rules
Next.js/TS modular monolith. Supabase PostgreSQL/Auth/Storage; Drizzle migrations; Zod; Tailwind/shadcn. Domain logic server-side. No private cross-module repository access. Resolve actor and tenant from trusted context. Never assume Drizzle inherits Supabase JWT RLS. No routine superuser/service_role bypass. Secrets server-only. NUMERIC for exact money/FX/ml; UTC; constraints/indexes. Critical commands transactional/concurrency-safe/idempotent. Posted events immutable; correct by reversal. Audit sensitive actions.

## Workflow
1. State scope, target files, dependencies and OPEN decisions.
2. Confirm branch/worktree and target environment.
3. Implement one vertical slice only.
4. Add migrations and tests.
5. Test success, denied, invalid, failure, retry and concurrency.
6. Review diff for secrets, tenant leakage, duplicated rules and unrelated changes.
7. Update docs to verified behavior.
8. Report exact files, commands/results, migration impact, known gaps and next dependency.
9. Wait for Owner acceptance before next major module.

## Git discipline
Use task branches; no force push; never use `git add .` or `git add -A`; stage named files only. Preserve legacy PRD/ERD. Never commit .env, keys, real customer/payment data, build output or backups.

## First implementation sequence
First repository/environment audit read-only. Then propose isolated O-013 proof; no write to existing scentora-os-dev or production. After proof and Owner approval, Phase 1 secure foundation. Do not generate the entire app in one broad task.

## Definition of done
Approved scope; tests pass; tenant/permission checks server-side; migrations reproducible; audit/idempotency; docs synchronized; diff reviewable; exact outcomes reported; Owner accepts.
