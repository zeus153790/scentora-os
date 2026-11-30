# Scentora OS Documentation

**Baseline:** Founder-approved planning baseline, 30 November 2026.  
**Repository:** `zeus153790/scentora-os`.

This directory is the authoritative specification set. The Founder owns product/business decisions; Codex implements approved requirements; the repository records the shared system design.

## Authority
1. Latest explicit Founder/Owner approval.
2. Approved decisions in `DECISIONS_LOG.md`.
3. `PRODUCT_REQUIREMENTS.md`, `BUSINESS_WORKFLOWS.md`, `MODULE_SPECIFICATIONS.md`.
4. Technical specifications: `ARCHITECTURE.md`, `SAAS_MULTI_TENANCY.md`, `DATABASE_DESIGN.md`, `SECURITY_ARCHITECTURE.md`, `RBAC_SPECIFICATION.md`, `APPROVAL_WORKFLOWS.md`, `DECANT_COSTING.md`.
5. `THREAT_MODEL.md`, `TESTING_STRATEGY.md`, `DEPLOYMENT_GUIDE.md`, `IMPLEMENTATION_PLAN.md`, `CODEX_GUIDE.md`.
6. `FOUNDER_CONTEXT.md` and `PROJECT_HISTORY.md` (context only).
7. Recommendations/assumptions (not approvals).

OPEN means do not invent a rule. Stop on conflicts and ask the Owner. Update affected documents together when a decision changes.

## Document map
- Product/business: Founder Context, Project History, Product Requirements, Business Workflows, Module Specifications, Decisions Log.
- Architecture/controls: Architecture, SaaS Multi-Tenancy, Database Design, Security Architecture, Threat Model, RBAC, Approval Workflows, Decant Costing.
- Delivery: Implementation Plan, Testing Strategy, Deployment Guide, Codex Guide.

Every Codex task begins with Founder Context, this README, Decisions Log, Product Requirements, Architecture, SaaS Multi-Tenancy, RBAC, Security, Implementation Plan and Codex Guide. Read relevant domain specifications before changing a module.

## Product direction
Internal Scentora by Zeus system first; future subscription SaaS for independent fragrance/decant businesses. Public onboarding and billing are deferred; tenant isolation is foundational.

## Legacy references
Preserve `Product requirements document (PRD).docx` and `erd for scentora.png`. They are historical only and do not override current specs.
