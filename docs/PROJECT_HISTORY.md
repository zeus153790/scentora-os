# Scentora OS — Project History and Business Context

**Purpose:** Preserve the business journey and the reasoning behind the system so future planning and implementation do not lose context. This is a working history, not an independent approval of business policy. Current approved decisions live in `DECISIONS_LOG.md`.

## 1. Business concept

**Scentora by Zeus** is a Myanmar-based fragrance business being developed with an accessible-luxury position: a blend of an elevated, premium-feeling experience and prices approachable to more customers.

The initial operating strategy is decants first, with retail bottles and tester bottles also in scope as sourcing and operations allow. Decants let customers explore fragrances in smaller quantities before committing to a full bottle.

The business is intended to sell online/social-commerce first, including channels such as Facebook, Messenger, TikTok and Telegram, while also supporting POS and walk-in activity. A public e-commerce storefront is not part of the initial internal-system release because it adds maintenance and operational complexity. It may be considered later.

## 2. Market and assortment observations

The Owner has observed four useful merchandising segments in the Myanmar fragrance-selling market:
- UAE
- Designer
- Niche
- Ultra-niche

These are Scentora's internal merchandising segments, not universal technical categories, quality grades or fragrance-origin definitions. Keep them separate from attributes such as brand, country of origin, concentration, scent family and target audience.

The Owner believes UAE and Designer fragrances may be more popular because of their more accessible price points. This is a market hypothesis and an initial assortment priority, not verified market research or a guaranteed sales forecast. Validate it using Scentora's own sales, demand and margin data.

## 3. Launch decant catalogue

The Owner confirmed exactly four initial decant sizes:
- 2ML
- 5ML
- 10ML
- 30ML

Do not add other sizes without a later explicit Owner decision.

The same fragrance and nominal size may be offered in different packaging designs. For example, a basic plastic atomizer and a more premium glass bottle may have different purchase costs and customer prices. Each sellable packaging choice must therefore be represented as a distinct SKU/variant with its own packaging supply consumption, cost evidence and MMK price history.

The system must not invent packaging designs, compatibility, suppliers, costs or prices. Record the actual options once they are sourced and confirmed by the Owner.

## 4. Discovery bundles

The Owner wants discovery bundles that allow customers to sample several fragrances at a more accessible combined price. One example discussed was a set of five different 2ML fragrances (10ML total). This is an example only; the bundle composition must be configurable and may combine fragrances from different merchandising segments.

A bundle is a composite offer made from explicit component SKUs, sizes and quantities. Component stock must be reserved and consumed correctly, and cost of goods sold must remain traceable to the actual component stock lots. Whether bundles may also be pre-packed and stocked as their own inventory remains an OPEN decision.

## 5. Promotions and seasonal activity

The Owner wants the system to support configurable commercial campaigns, including:
- Flash sales.
- Seasonal or event campaigns such as 11.11, Black Friday and New Year.
- Bundle offers.
- Gifts or samples with qualifying purchases.
- Other configurable discount mechanics once their rules are approved.

These are desired capabilities, not permission to activate arbitrary discounts. Campaign creation/approval/activation permissions, stacking, eligibility, usage limits and minimum margin policy remain OPEN in the Decisions Log. Until those decisions are approved, implementation is limited to draft and preview behavior and must preserve Owner/Administrator approval for discretionary discounts.

## 6. Business constraints and operating realities

- The business is being built in Myanmar; MMK is the base and customer-facing sales currency.
- Supplier purchases may involve USD, THB, SGD, CNY and EUR.
- Supplier sourcing and actual packaging choices must be supported by evidence such as supplier terms and invoices; do not fabricate supplier relationships or product provenance.
- Retail bottles, tester bottles and decants are different stock-managed variants. A source bottle allocated to decant production cannot simultaneously be available for full-bottle sale.
- A decant batch must track its source bottle, actual liquid consumed, output, packaging consumed and wastage.
- Revenue is not the same as profit. Reporting must account for historical COGS and relevant operating costs, fees, delivery costs, refunds and subsidies as the approved workflows require.
- Stock and financial history must be traceable. Posted events are corrected through reversals rather than silently overwritten.

## 7. System journey and technical direction

The project is an internal operations system called **Scentora OS**, intended to become the reliable system of record for catalogue, procurement, FX, inventory, decant production, orders, POS, payments, expenses and reporting.

The approved technology baseline is:
- Next.js and TypeScript.
- Supabase PostgreSQL as the single source of truth, with Supabase Auth and Storage.
- Drizzle ORM and Drizzle Kit for typed database access and reviewed migrations.
- Zod for server-boundary validation.
- Tailwind CSS and shadcn/ui.
- Vercel hosting.
- GitHub for source control and documentation.

The architecture direction is a modular monolith. Business rules belong in server-side domain services, and critical stock/financial operations must be transactional, concurrency-safe, idempotent and audited.

## 8. Project infrastructure and domain setup

The Owner has created:
- GitHub repository: `zeus153790/scentora-os`.
- Supabase development project: `scentora-os-dev`, in the Singapore region.
- Vercel project: `scentora-os`.
- Internal application domain: `scentora.nexamint.tech`.

The existing `www.nexamint.tech` website must be preserved. Do not modify its DNS records or redirect it as part of Scentora OS work unless the Owner explicitly approves the exact change.

Keep development and production data separate. A separate production Supabase project is required before production data is introduced. Secrets must never be committed to Git or exposed in browser code.

## 9. Delivery approach

The Owner chose a documentation-first, staged delivery process:
1. Establish and review business requirements, workflows, data rules, security architecture and unresolved decisions.
2. Resolve the decisions needed for a particular module.
3. Give Codex a small, explicit implementation task with acceptance criteria.
4. Implement that module as a vertical slice.
5. Run and review unit, integration, authorization, transaction, concurrency and relevant UI tests.
6. Review the changes and approve the next module.
7. Continue until the system is ready for real operations and production release gates are met.

Do not generate the entire application in one broad task. Do not use production data or perform production deployment merely because a development task is complete.

## 10. Deferred ideas and unresolved details

The loyalty concept **Scent Circle** was discussed but intentionally deferred until inventory and sales records are reliable. A previously discussed points conversion was only an example and is not an approved loyalty policy.

Other unresolved items—including landed-cost allocation, tax treatment, bottle residual value, wastage, labor/overhead, rounding, returns, reservation expiry, payment/COD handling, stock thresholds, authentication details, database connection/RLS design, backups, campaign policy, bundle pre-packing, actual packaging sourcing and target margins—remain in `DECISIONS_LOG.md`. Do not infer answers from this history.

## 11. How to use this history

Use this document to understand why Scentora OS exists and how the business is intended to operate. For current rules, check `DECISIONS_LOG.md` and the relevant current specification. When the Owner changes direction, update the Decisions Log and affected specifications; then revise this history if the long-term business context has materially changed.


## 12. Owner-confirmed SaaS direction (30 November 2026)
The Owner clarified that Scentora OS is intended to become a product that may be offered by monthly subscription to other small decant sellers and larger fragrance shops. Scentora by Zeus remains the first internal tenant. The application and database must therefore be tenant-ready from the foundation, including tenant-scoped users, roles, records, files, reports and audit events. Public onboarding, subscription billing, plan pricing, usage metering and platform support console remain deferred until the internal system is proven. This direction is approved in the current Decisions Log; it supersedes any earlier implication that the product is permanently single-business.
