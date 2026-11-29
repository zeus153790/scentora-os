# Scentora OS Documentation

This README is the navigation and reconciliation index. It does not independently approve business policy.

## Authority and change control

Use the following order when interpreting Scentora OS requirements:

1. The latest explicit Owner instruction or approval.
2. Approved entries in `DECISIONS_LOG.md`.
3. `PRODUCT_REQUIREMENTS.md` and `BUSINESS_WORKFLOWS.md`.
4. `ARCHITECTURE.md`, `RBAC_SPECIFICATION.md`, `DATABASE_DESIGN.md`, `DECANT_COSTING.md`, and `SECURITY_ARCHITECTURE.md`.
5. `IMPLEMENTATION_PLAN.md` and `CODEX_GUIDE.md`.
6. `FOUNDER_CONTEXT.md` and `PROJECT_HISTORY.md`.
7. Proposals, examples, and assistant assumptions.

An OPEN item, proposal, historical note, or legacy reference is not permission to invent business policy or implementation behavior. When an approved source conflicts with another approved source, stop and ask the Owner to resolve it.

## Authoritative project documents

### Owner and project context

1. `FOUNDER_CONTEXT.md` — Owner authority, collaboration expectations, and operating priorities.
2. `PROJECT_HISTORY.md` — business background, rationale, and historical context; it does not independently approve policy.

### Product, policy, and delivery

3. `PRODUCT_REQUIREMENTS.md` — v1 scope, core constraints, capabilities, and first-release acceptance.
4. `BUSINESS_WORKFLOWS.md` — operational workflows, controls, and explicitly unresolved rules.
5. `DECISIONS_LOG.md` — source of truth for approved, proposed, OPEN, and deferred business decisions.
6. `IMPLEMENTATION_PLAN.md` — operative revised staged delivery sequence, phase exits, and release gates.
7. `CODEX_GUIDE.md` — implementation rules, stop conditions, and definition of done.

### Technical specifications

8. `ARCHITECTURE.md` — application boundaries, modular-monolith architecture, environments, and technical OPEN items.
9. `RBAC_SPECIFICATION.md` — approved authorization model, protected actions, and remaining authorization design work.
10. `DATABASE_DESIGN.md` — logical entities, constraints, transaction boundaries, and data-integrity requirements.
11. `DECANT_COSTING.md` — currency, FX, cost-traceability, and production-costing requirements.
12. `SECURITY_ARCHITECTURE.md` — authentication, authorization, server/database boundary, data protection, and deployment safeguards.

## Recommended reading order

For a new contributor, ChatGPT, or Codex session:

1. Read `FOUNDER_CONTEXT.md`, `PROJECT_HISTORY.md`, and this index.
2. Read `DECISIONS_LOG.md`, `PRODUCT_REQUIREMENTS.md`, and `BUSINESS_WORKFLOWS.md`.
3. Read `IMPLEMENTATION_PLAN.md` and `CODEX_GUIDE.md` before proposing or implementing work.
4. Read the relevant technical specifications. Read `ARCHITECTURE.md` and `RBAC_SPECIFICATION.md` for every implementation task; additionally read the database, costing, and security specifications for any task that affects their domains.
5. Before implementation, inspect the current code and restate scope, approved assumptions, and blocking OPEN items.

## Legacy, non-authoritative references

- `Product requirements document (PRD).docx` — an earlier Fragrance OS draft retained for historical reference only. It contains superseded product, role, loyalty, payment-method, and delivery assumptions. It does not approve requirements or policies.
- `erd for scentora.png` — an earlier conceptual ERD retained for historical reference only. It is not the implementation data model and does not override `DATABASE_DESIGN.md`.

Do not delete, archive, or implement from these legacy files. When useful, read them only as background and resolve any difference in favor of the authority order above.

## Owner-confirmed launch scope

Launch decant sizes are exactly 2ML, 5ML, 10ML, and 30ML. Merchandising segments are UAE, Designer, Niche, and Ultra-niche. Packaging-specific decant SKUs and component-based discovery bundles are in scope. Campaigns remain draft/preview only until O-018 through O-020 are approved. Codex follows the revised staged Implementation Plan and its phase exit criteria.
