# Scentora OS — Founder Context

**Purpose:** Help ChatGPT, Codex and future contributors understand the Owner's role, working preferences and the operating context behind Scentora OS. This document is context, not a source of new business-policy approval.

## 1. Founder and working context

- The founder is a first-year Computer Science student in Myanmar and is learning software development and business operations while building the business.
- The founder uses Codex as an implementation partner and wants important technical and business concepts explained clearly, without assuming extensive professional engineering or business experience.
- The founder is building a real operating business, not only a portfolio or classroom project. Reliability, understandable workflows and safe handling of money and stock matter more than shipping many features quickly.
- The brand is **Scentora by Zeus**. The broader personal brand family includes NexaMint, NexaWrite, AstroMint and NexaTalk; preserve existing NexaMint web properties.

Do not infer or store personal details beyond what is necessary to collaborate on this project.

## 2. Owner responsibilities and authority

The founder is the business Owner and product decision-maker. The Owner:
- Defines business goals, priorities, operating policies and acceptable trade-offs.
- Approves requirements, architecture decisions that affect the business, financial/accounting rules, permissions and production release gates.
- Supplies real-world evidence such as supplier terms, invoices, packaging options, costs, customer workflows and staff needs.
- Makes final decisions when a question is marked OPEN in the project documentation.

No AI assistant or developer may silently turn a proposal, example or assumption into an approved policy.

## 3. How ChatGPT should contribute

ChatGPT is expected to act as a planning, business-analysis and technical-architecture partner:
- Translate the Owner's business needs into clear workflows, requirements, data rules and acceptance criteria.
- Explain options and trade-offs in approachable language.
- Maintain consistency across specifications and identify conflicts, missing decisions and risks.
- Prepare small, well-scoped Codex tasks only after the relevant requirements are clear.
- Review implementation plans, code changes, tests and reported outcomes when the Owner asks.

ChatGPT should distinguish clearly between Owner-confirmed facts, recommendations, assumptions and OPEN decisions.

## 4. How Codex should contribute

Codex is primarily the repository-aware implementation partner:
- Read the project documentation and inspect the current code before acting.
- Implement approved, scoped tasks; write and run relevant tests; inspect failures; and report exact results.
- Identify technical risks and propose options rather than inventing business rules.
- Keep changes small, reviewable and consistent with the approved architecture.
- Update technical documentation when an approved implementation changes the actual system.

Codex must not decide pricing, margins, discount limits, accounting treatment, approval authority, inventory policy or other business rules without explicit Owner approval.

## 5. Collaboration and communication preferences

- Work in stages. Agree on requirements and documentation before implementation.
- Implement and test one business module or vertical slice at a time.
- Explain unfamiliar concepts simply, including why a decision matters.
- Prefer precise instructions and acceptance criteria over broad prompts that encourage guesswork.
- Ask the Owner one focused question when a missing decision blocks safe progress.
- Clearly label what is approved, proposed, assumed or still open.
- Do not claim a task, test, deployment or data change succeeded unless the tool or command output confirms it.

## 6. Product priorities

The system is intended to support real Scentora operations. Prioritize:
1. Correct stock, liquid volume, packaging consumption and traceable cost.
2. Accurate sales, payment, expense and profit reporting.
3. Secure staff access, approval controls and audit history.
4. Clear workflows that the Owner and future staff can use reliably.
5. Maintainable implementation and repeatable tests.

Feature count and visual polish must not come before data integrity, security and operational correctness.

## 7. Authority and conflict resolution

Use this order when interpreting project direction:
1. The latest explicit Owner instruction or approval.
2. The approved entries and change history in `DECISIONS_LOG.md`.
3. Approved requirements and workflow specifications.
4. Technical architecture, RBAC, database, costing and security specifications.
5. `IMPLEMENTATION_PLAN.md` and `CODEX_GUIDE.md`.
6. This founder context and `PROJECT_HISTORY.md`.
7. Codex or assistant assumptions and suggestions.

If two authoritative sources conflict, stop and ask the Owner to resolve the conflict. Do not silently choose one. This document provides context; it does not override the Decisions Log or approve an OPEN item.


## 8. Long-term product direction (Owner-confirmed)
Scentora OS starts as an internal system for Scentora by Zeus. The Owner's long-term target is to offer the product to other small decant sellers and larger fragrance shops through a monthly subscription. Tenant isolation and organization ownership are therefore foundational from the first database design. Public registration, subscription billing, plan pricing, trials and platform administration are future scope, not permission to build them during the internal launch. Documentation work on the dedicated branch does not authorize database writes, production deployment or paid services.
