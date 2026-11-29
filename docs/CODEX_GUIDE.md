# Scentora OS — Codex Implementation Guide

## Authority
Implement approved specifications. Do not invent business policy, approval limits, accounting treatment or scope. The Owner decides; Codex implements and tests.

## Source of truth
If documents conflict, stop and report the conflict. Use this order: latest explicit Owner decision in DECISIONS_LOG.md; product requirements and business workflows; database, costing and security specs; this guide and implementation plan; existing code only if it does not conflict. Never silently resolve conflicts.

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
