# Scentora OS — Codex Implementation Guide

## First: understand the project and the Owner

Before planning work in a new Codex session, read:
1. `docs/FOUNDER_CONTEXT.md`
2. `docs/PROJECT_HISTORY.md`
3. `docs/README.md`
4. `docs/DECISIONS_LOG.md`, `docs/ARCHITECTURE.md`, and `docs/RBAC_SPECIFICATION.md`.
5. The relevant product, workflow, implementation, and remaining technical specification documents.

The Founder Context explains roles and collaboration expectations. Project History explains the business journey. Neither document overrides an approved business decision.

## Authority

Implement approved specifications. Do not invent business policy, approval limits, accounting treatment or scope. The Owner decides; Codex implements and tests.

If documents conflict, stop and report the conflict. Use this order:
1. Latest explicit Owner decision or approval.
2. `DECISIONS_LOG.md`.
3. Product requirements and business workflows.
4. Architecture, RBAC, database, costing and security specifications.
5. This guide and implementation plan.
6. Founder context and project history.
7. Codex assumptions (never authoritative).

Never silently resolve conflicts or treat an example, recommendation or assumption as approval.

## Before each task

Read relevant docs and current code. State scope, expected files, assumptions and unresolved decisions. If missing information affects money, stock, security, permissions or irreversible data, stop and ask. Prefer a small tested vertical slice.

## Implementation rules

- Use Next.js, TypeScript, Supabase PostgreSQL/Auth/Storage, Drizzle, Zod, Tailwind and shadcn/ui.
- Use a modular monolith; business rules belong in server-side domain services.
- Use reviewed Drizzle migrations; no undocumented manual schema changes.
- Keep secrets server-side. Never commit environment files, keys, passwords or tokens.
- Never expose privileged database access or arbitrary SQL to browser code.
- Validate untrusted input and enforce authorization on every protected server operation. UI hiding is not security.
- Use exact decimal-safe arithmetic for money, FX and ml.
- Critical operations must be transactional, concurrency-safe and idempotent.
- Posted stock/financial events are immutable; correct through reversals.
- Preserve audit attribution and historical snapshots.
- Build responsive desktop/mobile screens with loading, empty, validation and error states.

## Security and business rules

Do not run migrations against production. Use development credentials/data. Do not assume direct Drizzle connections inherit Supabase Auth RLS context. Follow the approved server authorization boundary. Do not weaken Owner/Admin discount/refund approvals or FX approval. Manager stock-adjustment approval stays disabled until threshold and basis are configured. Accountant access must not expose restricted customer, supplier, inventory or SKU-level commercial data.

## Tests and reporting

Run formatting, lint, typecheck and relevant tests. Add unit tests for business rules, integration tests for constraints/transactions, authorization tests for allowed and denied paths, and retry/concurrency tests for critical writes. Report exact commands and outcomes. Never claim tests passed if not run.

## Git discipline and definition of done

Use task-specific branches unless directed otherwise. Keep commits focused. Do not force-push shared history. Do not commit secrets, customer data or build artifacts. Do not change approved specs without Owner approval. A task is complete only when it matches scope, tests pass, security/failure cases are addressed, migrations are reproducible, deviations are documented and the Owner can review the diff.

## Stop conditions

Ask before inventing a financial rule or threshold, weakening security, changing posted records destructively, modifying production data/DNS, adding paid services/external integrations or materially expanding v1.

## Codex rules for packaging, bundles and promotions

- Enforce launch decant sizes 2ML, 5ML, 10ML and 30ML server-side.
- Model merchandising segment separately from technical fragrance attributes.
- Each packaging choice is a distinct sellable SKU linked to decant size and packaging supply. Track actual consumption and immutable cost snapshots.
- Discovery bundles are component recipes. Reservation, sale and cancellation process all component stock atomically with component-level lot allocations and idempotency.
- Until O-018 through O-020 are approved, promotions may be drafted/previewed only. Do not activate or auto-apply campaigns.
- Never invent bottle designs, costs, prices, margins, bundle compositions, campaign stacking or discount limits.
- Test unsupported sizes, multiple packaging variants, component shortage, atomicity, cancellation release, retries and promotion permission denial.
