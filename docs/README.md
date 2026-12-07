# Scentora OS Documentation

**Baseline:** Founder-approved planning baseline, 30 November 2026.  
**Repository:** `zeus153790/scentora-os`.

This directory is the authoritative specification set. The Founder owns product/business decisions; Codex implements approved requirements; the repository records the shared system design.

## Authority
1. Latest explicit Founder/Owner approval.
2. Approved decisions in `DECISIONS_LOG.md`.
3. `FOUNDATION_BLUEPRINT.md` — consolidated implementation map and approved foundation baseline.
4. `PRODUCT_REQUIREMENTS.md`, `BUSINESS_WORKFLOWS.md`, `MODULE_SPECIFICATIONS.md`.
5. Technical specifications: `ARCHITECTURE.md`, `SAAS_MULTI_TENANCY.md`, `DATABASE_DESIGN.md`, `SECURITY_ARCHITECTURE.md`, `RBAC_SPECIFICATION.md`, `APPROVAL_WORKFLOWS.md`, `DECANT_COSTING.md`.
6. `THREAT_MODEL.md`, `TESTING_STRATEGY.md`, `DEPLOYMENT_GUIDE.md`, `IMPLEMENTATION_PLAN.md`, `CODEX_GUIDE.md`.
7. `FOUNDER_CONTEXT.md` and `PROJECT_HISTORY.md` (context only).
8. Recommendations/assumptions (not approvals).

OPEN means do not invent a rule. Stop on conflicts and ask the Owner. Update affected documents together when a decision changes. The Foundation Blueprint consolidates the baseline but does not close the OPEN decisions in the Decisions Log.

## Document map
- **Start here:** `FOUNDATION_BLUEPRINT.md`.
- Product/business: Founder Context, Project History, Product Requirements, Business Workflows, Module Specifications, Decisions Log.
- Architecture/controls: Architecture, SaaS Multi-Tenancy, Database Design, Security Architecture, Threat Model, RBAC, Approval Workflows, Decant Costing.
- Delivery: Implementation Plan, Testing Strategy, Deployment Guide, Codex Guide.
- Implementation runbooks: `DATABASE_FOUNDATION_RUNBOOK.md` documents the committed access/catalogue schema migrations, local-only browser setup, restricted loopback runtime, and the O-013 gate. `O013_ARCHITECTURE_COMPARISON.md`, `O013_DECISION_RECOMMENDATION.md`, `O013_SECURITY_TEST_MATRIX.md`, and `O013_POC_RESULTS.md` record the provisional database-access decision and evidence; they do not close O-013.

Every Codex task begins with Founder Context, this README, Foundation Blueprint, Decisions Log, Product Requirements, Architecture, SaaS Multi-Tenancy, RBAC, Security, Implementation Plan and Codex Guide. Read relevant domain specifications before changing a module.

## Product direction
Complete internal Scentora by Zeus business operating system first; architecture supports future monthly subscription SaaS for independent fragrance/decant businesses. Tenant isolation is foundational. Public onboarding, billing, trials, usage metering and platform administration are deferred. The initial operation uses one organization and one main location; the data model is tenant-ready and multiple-location-ready.

## Legacy references
Preserve `Product requirements document (PRD).docx` and `erd for scentora.png`. They are historical only and do not override current specs.
