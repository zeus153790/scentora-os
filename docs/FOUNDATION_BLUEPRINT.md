# Scentora OS — Authoritative Foundation Blueprint

**Status:** Founder-approved implementation blueprint  
**Baseline date:** 30 November 2026  
**Repository:** `zeus153790/scentora-os`  
**Product:** Scentora OS  
**Business:** Scentora by Zeus  
**Release strategy:** Complete internal business operating system, architected for future SaaS  
**Authority:** This document consolidates the approved product, business, architecture, data, security, and delivery baseline. The Owner Decisions Log remains the canonical register of individual approvals and OPEN decisions.

---

## 1. Executive direction

Scentora OS is the dependable business operating system for Scentora by Zeus, a Myanmar fragrance business with an affordable-luxury position. The business starts with decants and also supports retail and tester bottles as sourcing and operations allow. Sales are social-commerce-first, with in-store POS and walk-in support.

The first release must provide the essential capabilities required to operate the real business: catalogue, procurement, FX and costing, inventory, source-bottle tracking, decant production, POS, sales, orders, payments, fulfillment, returns, suppliers, customers, expenses, reporting, staff access, approvals and audit history.

The first release is internal. It is not a public storefront or a public SaaS launch. However, tenant isolation and organization-aware architecture are foundational because the long-term product direction is a monthly subscription system for other independent fragrance and decant businesses. Scentora by Zeus is the first tenant. Public signup, onboarding, subscription billing, plan enforcement, trials, usage metering and platform administration are deferred.

**Foundational principle:** correctness of stock, liquid volume, packaging, cost, money, authorization and historical records takes priority over feature count and visual polish. The UI may evolve; the business rules and data integrity must remain dependable.

## 2. Authority, scope and interpretation

### 2.1 Decision authority

Use this precedence:

1. Latest explicit Founder/Owner approval.
2. Approved entries and history in `DECISIONS_LOG.md`.
3. Approved product, workflow and module specifications.
4. Technical architecture, SaaS, database, security, RBAC, approval and costing specifications.
5. Testing, deployment and implementation guidance.
6. Founder context and project history.
7. Recommendations or implementation assumptions.

If authoritative sources conflict, stop and report the exact conflict. Do not silently choose a policy. An item marked **OPEN** is not approval to invent a value, permission, accounting treatment or operational rule.

### 2.2 What this blueprint approves

The Owner approves this consolidated product direction, scope, architecture baseline, module map, business invariants, quality standard and dependency-led implementation approach. This is the authoritative starting blueprint for implementation.

This approval does **not** silently decide the separately recorded OPEN matters in Section 15. Those remain explicit gates for the affected workflows. Implementers may build safe draft, capture, preview or non-posting behavior where specified, but must not activate a workflow whose correctness depends on an unresolved policy.

### 2.3 Release scope

**Included in the internal release:** complete essential business operations for one Scentora organization, initially one main operating location, with tenant-ready and multiple-location-ready data architecture.

**Architectural capability from the beginning:** organization-scoped users, roles, records, stock, files, reports, exports, jobs, caches and audit events. Future users may belong to multiple organizations and must see only the selected, verified organization context.

**Deferred product scope:** public storefront, customer portal/accounts, public staff signup, SaaS onboarding, plans, trials, recurring billing, billing provider/webhooks, usage metering, subscription entitlements, tenant suspension/cancellation/deletion workflows, platform support console, loyalty/Scent Circle, native mobile apps, automated courier/messaging integrations, AI forecasting/recommendations, advanced general ledger/statutory accounting, and multi-branch operational UI. Do not build deferred features merely because the architecture can support them.

## 3. Product and operating context

- Brand: **Scentora by Zeus**.
- Positioning: affordable luxury.
- Market and operating currency: Myanmar; MMK is the base, reporting and customer-facing sales currency.
- Sales channels: Facebook, Messenger, TikTok, Telegram, telephone and manually recorded sources, plus POS/walk-in.
- Supplier currencies: USD, THB, SGD, CNY and EUR.
- Launch decant sizes: exactly 2ML, 5ML, 10ML and 30ML. Other sizes require a later Owner decision.
- Internal merchandising segments: UAE, Designer, Niche and Ultra-niche. These are editable business classifications, not universal technical taxonomy, origin or quality ranking. Keep them separate from brand, origin, concentration, scent family and target audience.
- UAE and Designer are initial assortment priorities based on the Owner's market observation, not a verified forecast.
- The same fragrance and nominal size may have multiple packaging variants. Each sellable packaging choice is a distinct SKU with its own MMK price history, packaging consumption and cost snapshot. Actual designs, sourcing and size compatibility must be confirmed; never invent them.
- Discovery bundles may combine fragrances, sizes and packaging as explicit component SKU/quantity lines. Example compositions are not fixed catalog rules.

## 4. Approved technology and application architecture

### 4.1 Technology baseline

- Next.js App Router, React and TypeScript.
- One deployable **modular monolith**; frontend and backend are part of the same Next.js application.
- Supabase PostgreSQL is the authoritative source of truth.
- Supabase Auth owns authentication identities and sessions.
- Supabase Storage holds product media and private business evidence.
- Drizzle ORM and Drizzle Kit provide typed database access and version-controlled migrations.
- Zod validates untrusted input at server boundaries.
- Tailwind CSS and shadcn/ui provide the component and styling foundation.
- Vercel hosts the Next.js application.
- GitHub is the source of truth for code, migrations and documentation.

Do not introduce microservices or a separate backend deployment without a documented technical reason and Owner approval. Exact package versions, runtime connection configuration and deployment settings are technical choices to validate against current vendor documentation during implementation.

### 4.2 Logical layers

1. **Presentation:** responsive pages, forms, tables, dialogs, navigation and dashboards.
2. **Server boundary:** authentication, trusted actor/tenant resolution, Zod validation, authorization, safe errors and rate/abuse controls.
3. **Domain services:** business workflows, policy enforcement and state transitions.
4. **Data access:** module-owned Drizzle repositories and narrowly scoped database functions where justified.
5. **Database:** constraints, indexes, transactions, append-only ledgers, RLS/grants and audit.
6. **Adapters:** isolated optional external references and future integrations.

Business rules never live only in React components. Client-supplied identity, tenant, role, price, discount, payment state, stock quantity or approval status is untrusted. Modules communicate through explicit public service contracts; a module must not bypass another module's domain service for a critical state transition.

### 4.3 Environments and deployment

- Local development uses synthetic data and isolated local/test infrastructure.
- PoC and preview/staging use isolated non-production Supabase infrastructure.
- Existing `scentora-os-dev` is not disposable and must not be modified for a PoC or destructive test without explicit Owner approval.
- Create a separate production Supabase project before real production/customer data is stored.
- Vercel local/preview/production environment variables and Supabase targets must be separate. Preview must never point at production.
- Intended app domain: `scentora.nexamint.tech`. Preserve `www.nexamint.tech`; no DNS/redirect change without explicit approval.
- Secrets and privileged database credentials remain server-only and are never committed or exposed through browser bundles.
- All schema changes are reviewed Drizzle migrations committed to Git. No undocumented manual schema edits.

## 5. Business module catalogue

All modules are tenant-scoped where they own business data. Each module owns its rules, validation, public service interface, data access, audit behavior and tests.

### 5.1 Identity, organization and access
- Individual Supabase Auth accounts; no shared staff logins and no dummy accounts.
- Staff profile, active/inactive lifecycle, invitations/recovery under Owner control; no public staff self-registration.
- Organization, membership, selected workspace context, organization settings and locations.
- One Scentora organization and one main location at launch; schema/services must support multiple organizations and locations.
- RBAC roles, permission catalogue, user-role assignments, direct ALLOW/DENY overrides and approval controls.
- Audit trail and governed system settings.

### 5.2 Catalogue and merchandising
- Brands, fragrances, technical attributes and editable merchandising segments.
- Stock-managed variants/SKUs for retail bottles, tester bottles and decants.
- Exactly 2/5/10/30ML launch decant sizes.
- Distinct packaging variants and packaging supply SKUs, design/size compatibility and consumption recipes.
- MMK price history, archive status, product media and historical price snapshots.
- Discovery bundle definitions with explicit component SKU, size and quantity lines.
- Campaign/promotion configuration in draft/preview only until O-018–O-020 are resolved.

### 5.3 Suppliers, purchasing, receiving and FX
- Supplier profiles, contacts, terms and archive lifecycle.
- Purchase orders, line items, supplier currency, invoice/document evidence and partial receipts.
- Goods receipts record received, accepted and rejected quantities and condition.
- Purchase orders do not create stock. Only posted accepted goods receipt quantities create stock lots and receipt movements.
- Supplier obligations and deposits, partial payments and multiple payment allocations.
- Manual applied FX in MMK per one foreign-currency unit, effective on goods-receipt date.
- Owner/Administrator can enter and approve applied FX. Manager may propose but cannot approve. Other staff are view-only. Pending required FX approval blocks receipt posting.
- Optional Binance P2P USDT/MMK reference is indicative only, clearly labeled, manually reviewed, never auto-applied, and never used for trading or credential collection.
- Preserve original currency, rate direction, rate/evidence snapshots, MMK equivalent and entering/approving actors.

### 5.4 Inventory and stock control
- Locations, stock lots, append-only inventory movement ledger, reservations, counts, adjustments, transfers, quarantine, damage and availability.
- Stock on hand derives from posted movements; reservations reduce available quantity, not physical on-hand quantity.
- Negative stock is blocked in normal operations, server-side and transactionally.
- No silent edits to posted movements; corrections use reversal/correction events.
- Products and suppliers are archived rather than deleted where historical records reference them.
- Physical source-bottle identity, initial usable liquid volume, remaining ML, allocation, consumption and wastage.
- A bottle allocated to decant production cannot simultaneously be available for full-bottle sale.
- Independent stock adjustment approval: requester, counter, preparer and approver must be appropriately separated. Until an Owner-configured threshold and measurement basis exist, Owner/Administrator approval is required. Manager authority is limited to eligible within-threshold adjustments and the independence rules in D-035.

### 5.5 Decant production and costing
- Draft and completed production batches.
- Source bottle allocation and actual liquid volume consumed.
- Output SKU(s), nominal size, units attempted, accepted and rejected.
- Packaging components consumed, damaged/rejected packaging and measured wastage.
- Batch cost allocation, source-lot traceability, operator, timestamps and reason/evidence.
- Completion is atomic and idempotent: consume liquid and packaging, record wastage, and create sellable stock only for accepted output.
- Completed batches are immutable; corrections use reversal/rework.
- Do not fabricate fill tolerance, acceptable wastage, residual bottle value, labor/overhead inclusion or rounding rules while their related decisions remain OPEN.

### 5.6 Customers, orders, POS and sales
- Customer profiles and necessary contact/channel details, notes and purchase history, with restricted access and privacy controls.
- POS/walk-in sales and social-commerce orders are distinct workflows.
- POS requires an open cash session. Record opening float, drawer movements, expected close, counted close, variance, reason and actor.
- Order channels include Facebook, Messenger, TikTok, Telegram, phone and manual source.
- Separate order, payment and fulfillment states.
- Confirmed order prices are immutable snapshots. Authorized edits require a reason and history. Insufficient stock must preserve the original order state.
- Reservations reduce availability, not on-hand stock. Default reservation duration is 24 hours from confirmation, Owner-configurable; notify before expiry; staff request extension and Manager/Administrator/Owner approves. Shipped quantities remain protected. Detailed expiry edge cases remain O-008.
- Multiple shipments per order are supported. Remaining quantities remain reserved. Dispatch is by Manager/Administrator/Owner. Stock deduction is atomic and cannot exceed remaining quantity.
- Order completes when all items are delivered or otherwise resolved and required payment is confirmed. Cancellations remain recorded and release eligible reservations.
- Templates may be prepared for manual staff sending; no automated social/courier integration in this release.

### 5.7 Payments, COD, refunds, returns and fulfillment
- Payments, deposits, partial payments and allocations are separate from order and shipment status.
- Screenshot/receipt evidence is accepted as initial verification evidence but is not proof of bank settlement. Preserve evidence, submitted/verified/disputed/settled states, references, timestamps, verifier and fraud controls.
- Sales/Manager/Administrator/Owner may verify according to D-044; suspicious/disputed cases receive independent review where practical.
- COD: customer payment is recognized operationally when courier confirms collection; courier remittance to Scentora is a separate event and is reviewed by Manager/Administrator/Owner.
- Manual courier workflow records courier, tracking, dispatch, fee, status, recipient and evidence.
- Every refund requires Owner/Administrator approval. Refund amount is capped by original paid allocation less prior refunds, not current catalogue price. Prefer original payment method; record exceptions.
- Manager is primary complaint/return authorization role; Administrator/Owner may authorize.
- Returned goods are inspected first and quarantined until disposition. Opened/used decants are never resold.
- Customer chooses refund or replacement of the originally ordered item. Scentora pays replacement delivery for Scentora fulfillment/delivery error.
- Sales/order completion, payment collection, courier remittance and formal accounting revenue recognition are distinct concepts.

### 5.8 Expenses, finance and reporting
- Expense categories, drafts, amounts/currency/date/evidence and posted records; expense approval policy remains O-010.
- Supplier payable balances and payment allocations; cash drawer and payment reconciliation.
- Reports distinguish gross/net sales, discounts, refunds, COGS, gross profit, operating expenses, delivery fees/subsidies, payment fees, COD collection/remittance and reconciliation.
- Gross profit must never be labeled net profit.
- Reports and exports are permission-scoped. Export access is separate from view access; exports are audited with actor, report, filters, timestamp, row count and expiry/reference.
- Accountant access is restricted to bookkeeping and reconciliation. Do not expose broad customer/commercial data, detailed SKU performance, negotiated supplier terms, granular margins or unrestricted inventory history by default.

### 5.9 Bundles, promotions, notifications and settings
- Discovery bundles are composite offers. Reserve/deduct every component atomically or none; preserve component-level lot allocation and COGS. Snapshot composition and price on the order.
- Pre-packed bundle stock remains disabled until O-021 is resolved.
- Desired promotion mechanics include fixed/percentage discounts, fixed bundle price, buy-X-get-Y, gifts/samples, flash and seasonal campaigns. Campaigns are draft/preview only until authority, stacking, eligibility, limits and margin policy (O-018–O-020) are approved.
- Notifications include low stock, approvals, outstanding balances, order changes, reservation expiry and operational exceptions.
- Settings include business profile, currency, timezone, numbering, catalogue/inventory configuration, permission configuration and user preferences.

### 5.10 Future platform SaaS administration
Future separate platform domain: subscription plans, entitlements, billing, usage, tenant lifecycle and support grants. Platform operators are not tenant Administrators. Support access must be purpose-limited, time-limited, approved and audited. No platform billing/onboarding implementation in the internal release.

## 6. Domain data relationships and source-of-truth model

This section is the conceptual relationship map. The detailed table-by-table schema, types, indexes, constraints and migrations remain in `DATABASE_DESIGN.md`; implementation must reconcile both documents.

### 6.1 Organization and access graph
- `organizations` own tenant data.
- `organization_members` link Auth users to organizations and carry active membership state.
- `profiles` describe staff identities; they do not store credentials.
- `roles`, `permissions`, `user_roles`, `role_permissions` and `user_permission_overrides` define tenant-scoped authorization.
- `locations` belong to an organization.
- Tenant-owned business records carry mandatory `organization_id`; location-sensitive stock records also reference a tenant-owned `location_id`.

### 6.2 Catalogue and supply graph
- Brand → Fragrance → stock-managed Variant/SKU.
- Variant → Price History.
- Packaging Supply/Design → compatibility and consumption recipe → packaging SKU/variant.
- Supplier → Purchase Order → Purchase Order Lines.
- Purchase Order → Goods Receipt(s) → accepted/rejected receipt lines.
- Goods Receipt → approved FX snapshot, landed-cost components, supplier obligation and stock lots.
- Supplier Obligation → one or more Supplier Payments/Allocations.

### 6.3 Inventory and production graph
- Organization + Location + SKU → Stock Lot(s).
- Stock Lot → append-only Inventory Movements and FIFO allocations.
- Reservations reference order/component demand and eligible stock allocations.
- Physical Bottle Unit → source receipt lot, initial/remaining ML, decant allocation and bottle events.
- Production Batch → source bottle/liquid inputs + packaging inputs + wastage + output SKU lines.
- Completed batch → accepted finished-decant stock lots; rejected output remains non-sellable and traceable.
- Stock adjustments/counts/transfers/quarantine create immutable movement or state events with actor, reason and approval.

### 6.4 Sales and money graph
- Customer → Order → Order Lines (immutable SKU/description/price/discount snapshots).
- Order → Reservation(s) → Shipment(s) → Shipment Lines/Delivery Evidence.
- POS Sale → Sale Lines and historical inventory/COGS allocations; POS sale also references cash session where applicable.
- Order completion creates/links the operational sale record at the approved posting point; do not duplicate revenue.
- Payment → Payment Allocation(s) → order/sale or supplier obligation as appropriate.
- COD Collection and Courier Remittance are separate records/events.
- Refund → original payment allocation and original sale/order line; prior refunds reduce refundable balance.
- Return/Inspection → quarantine/restock/write-off/replacement decision and linked stock events.
- Expense → category, evidence, payment and approval/posting events.
- Reports are derived from authoritative operational, inventory and payment records, not manually edited totals.

### 6.5 Cross-cutting records
- Audit Event records tenant, actor, action, target, timestamp, outcome, reason/approval and safe before/after detail.
- Idempotency records/keys protect retryable commands.
- File metadata is tenant-owned and private by default; storage path is not authorization.
- Exports record tenant, actor, report/filter scope, row count, file reference and expiry.
- Background jobs/webhooks include tenant context, ownership verification and idempotency.

### 6.6 Data integrity rules
- Use UUIDs for internal entity identity and stable human-facing SKU/permission/document codes where needed.
- Use PostgreSQL `NUMERIC` for money, FX, ML, rates, percentages and cost calculations. Never use floating point as the source of truth.
- Store timestamps as UTC `timestamptz`; display in configured business timezone.
- Use foreign keys, CHECK constraints, tenant-scoped unique constraints, composite foreign keys where practical, and indexes supporting tenant predicates.
- Posted inventory/financial records are append-only; corrections use linked reversal/replacement records.
- Preserve immutable price, FX, lot-cost, allocation, COGS, order and batch snapshots.
- PostgreSQL is the source of truth for stock, money, sales, costs, payments and audit history.

## 7. Security, authorization and privacy baseline

### 7.1 Identity and tenant context
- Authenticate every request; resolve actor from the verified Supabase Auth session on the server.
- Resolve organization from a verified active membership and explicit selected workspace. A client may request a workspace switch but cannot assert membership.
- Never trust organization ID from URL, header, form, local storage or user metadata as proof of membership.
- Missing, ambiguous, inactive or revoked context fails closed.
- A user may belong to multiple tenants in future; each request operates only in the verified selected organization.
- Individual staff accounts only; no shared logins. Inactive staff lose future access while historical attribution remains.

### 7.2 RBAC and approvals
- Roles: Owner, Administrator, Manager, Sales Staff, Inventory Staff, Accountant. Fulfillment Staff is optional future role and is not seeded unless separately approved.
- A user may hold multiple roles; permissions are the union of active role grants.
- User-level ALLOW/DENY overrides are reasoned, audited and time-bounded where appropriate. Explicit DENY wins; no grant means denied.
- Authorization uses stable permission keys, not role-name checks embedded in business code.
- Protect Owner-only authority, ownership transfer, last Owner and self-escalation.
- Enforce permissions server-side and at database boundaries where applicable. UI hiding is never security.
- Sensitive actions use requester/approver separation. Stock adjustment additionally separates requester, counter, preparer and approver as required by D-035.
- Discounts and refunds always require Owner/Administrator approval. FX proposal/approval rules are defined in Section 5.3. Stock adjustment Manager authority remains disabled until threshold/basis are configured.

### 7.3 Accountant data boundary
Allowed only as required for bookkeeping/reconciliation: payment records/references and settlement reconciliation; expense records/evidence; cash-session totals/reconciliation differences if enabled; aggregate totals by payment method/expense category; aggregate revenue, expense and COGS figures; narrow exports omitting customer identifiers and detailed commercial breakdowns.

Denied by default: customer identity/contact/conversation/history; customer-linked order lines/spend; SKU/product rankings, velocity, demand, channel/campaign performance; pricing/discount strategy; supplier directory/negotiated terms/price history except specifically granted invoice task; detailed SKU/location stock/movements; SKU unit costs/margins/profitability; user/role/permission/security/audit administration; approval authority; bulk customer/order/supplier/product-performance/inventory exports. Enforce server-side field/data scope and purpose-built aggregate views; do not fetch restricted data and hide it in the UI.

### 7.4 Database and application controls
- Apply RLS to exposed tables and validate grants and policies together.
- A direct Drizzle PostgreSQL connection does not automatically inherit the caller's Supabase JWT or Data API RLS context. Explicitly prove the chosen runtime identity/context model; do not assume.
- No routine unrestricted `service_role`, postgres or superuser bypass path for normal business operations.
- Use least-privilege runtime DB role and narrow transaction-scoped tenant/actor context; prove connection-pool cleanup and concurrency behavior.
- Private Storage by default; independently verify tenant and object ownership; short-lived signed URLs.
- Reauthorize downloads/exports; tenant-scoped cache keys, search, jobs and webhook handlers.
- Parameterized SQL, Zod validation, output encoding, CSP/CSRF/session controls, secure cookies, rate limits and safe file upload rules.
- Secrets never enter browser code, logs, error messages, Git or documentation.

### 7.5 Audit
Audit sensitive/business-critical events: identity and role changes, overrides, product/price changes, FX entry/approval, receiving, stock movements, bottle allocation, production, discounts, order edits/completion/cancellation, shipment, payment verification/allocation, COD/remittance, refunds, returns, expenses, exports and permission denials where appropriate. Records include tenant, actor, action, entity, timestamp, outcome, reason, approver and safe before/after detail. Audit is append-only to ordinary users and must not store secrets or unnecessary personal data.

### 7.6 Threats to test
Cross-tenant IDOR/joins/files/reports/exports/cache/jobs; actor/tenant spoofing; privilege escalation; self-approval/collusion; stock races; duplicate commands; forged payment evidence; cash drawer manipulation; SQL injection/XSS/CSRF/session theft; unsafe uploads; destructive history edits; export abuse; secret leakage; webhook replay/forgery; backup failure.

## 8. Financial, inventory and costing invariants

### 8.1 Purchasing and landed cost
Capture supplier invoice currency/amount, ordered/received/accepted/rejected quantity, item price/discount/tax, freight/insurance/customs/brokerage/other attributable charges, FX snapshot and supporting evidence. Shared-charge allocation, recoverable tax and supplier-credit treatment remain OPEN (O-001/O-002 and related items). Do not invent a universal allocation basis.

### 8.2 FX
Manual applied rate is authoritative; rate direction is MMK per one foreign-currency unit; effective date is goods receipt date. Keep original currency and immutable rate snapshot. Supplier settlement may use a different FX snapshot; record realized difference separately when accounting policy is approved. Later rates never rewrite historic stock-lot cost or completed batch cost. Optional USDT/MMK P2P observation is indicative only and never auto-applied.

### 8.3 Provisional FIFO
FIFO is the proposed default for eligible lots of the same SKU/location; it remains a proposed costing method unless the Owner Decisions Log explicitly promotes it. Each accepted receipt creates a lot with immutable MMK unit cost. Sale/production allocation records quantity and cost snapshot. COGS comes from historical allocations, not current catalogue cost or current FX. Do not treat FIFO as fully approved merely because the architecture supports it.

### 8.4 Source bottle and decant costing
Track each physical bottle, receipt lot, landed cost, initial usable ML, remaining ML, actual ML consumed, wastage and batch references. Provisional liquid cost per ML derives from bottle landed cost divided by initial usable ML, subject to OPEN bottle presentation/residual-value treatment. Batch cost captures liquid, packaging and only other costs explicitly approved for inclusion. For multi-SKU batches allocate liquid by actual ML consumed, packaging to consuming SKU/unit, and shared costs using a documented approved basis. Only accepted units create sellable stock. Do not fabricate fill tolerance, normal/abnormal wastage, labor/overhead or rounding policy.

### 8.5 Profit and reporting
Net sales, discounts, allocated refunds and historical COGS must be separately traceable. Gross profit is net sales less COGS; gross margin is not applicable where net sales is zero. Gross profit is not net profit. Expenses, delivery, payment fees, subsidies and other overheads are separate. Operational sales are not automatically formal accounting revenue recognition.

## 9. Application experience and accessibility

The application must support:
- English and Myanmar language switching across the entire interface.
- Light, Dark and System appearance modes.
- Persisted user preferences, with sensible defaults and safe server/client rendering.
- Responsive desktop, tablet and mobile browser layouts.
- Consistent reusable design tokens and components.
- Accessible labels, keyboard navigation, focus states, contrast and readable Myanmar typography.
- Localized validation, errors, notifications, dates, numbers and currency presentation.

Translation must use centralized message dictionaries/keys; do not scatter hard-coded UI strings. Locale and theme preferences must not affect authorization or business calculations. UI is replaceable; module contracts and domain rules must not depend on presentation components.

## 10. Testing, reliability and definition of done

### 10.1 Test layers
- Static: TypeScript, lint, formatting, dependency and secret scans.
- Unit: permission resolution, pricing, discounts, FX, costing, refund limits, reservation and state transition rules.
- Integration: repositories, DB constraints, transactions, RLS/grants, Storage and audit.
- Contract: module and adapter interfaces.
- End-to-end: complete staff business journeys.
- Security/abuse: IDOR, tenant escape, escalation, injection, XSS/CSRF, upload, export and rate-limit tests.
- Concurrency/retry: simultaneous stock reservation/sale/production, duplicate payments/refunds/shipments, retries and pool reuse.
- Recovery: backup restoration and operational runbooks.

### 10.2 Required business tests
- PO creates no stock; accepted receipt posts once; rejected stock is unavailable; pending FX approval blocks posting.
- Supplier partial payments allocate correctly and do not double-count acquisition cost.
- No negative stock under concurrent requests; reservation and release are consistent.
- Bottle cannot be simultaneously full-bottle sellable and decant-allocated.
- Decant completion consumes actual ML and packaging exactly once; only accepted output is sellable.
- POS requires open cash session; sale, stock, payment and drawer movements reconcile.
- Order price snapshots remain immutable; insufficient-stock edits preserve original order.
- Shipment quantities cannot exceed remaining order quantity.
- COD collection and courier remittance remain distinct.
- Refunds cannot exceed original paid allocation less prior refunds and require Owner/Administrator approval.
- Returns are inspected/quarantined; opened decants are never resold.
- Archive preserves history.
- Bundle shortage is atomic; campaign activation remains blocked while O-018–O-020 are OPEN.
- Accountant data boundaries and export restrictions are tested through direct server/API calls.

### 10.3 Security and tenant tests
For every exposed table, test SELECT/INSERT/UPDATE/DELETE allow and deny behavior. Verify allowed writes produce expected effects; distinguish grant denial from RLS-filtered empty results. Test tenant A/B across direct IDs, joins, nested resources, storage, reports, exports, caches and jobs. Test composite FK rejection, membership revocation, role union, DENY precedence, expiry, last-Owner protection and no self-escalation.

### 10.4 Reliability requirements
Critical commands must be atomic, concurrency-safe and idempotent. A failed operation must not leave partial business records. Use idempotency keys and database constraints for retryable operations. Reconcile ledgers and balances from source records. Do not claim zero bugs; demonstrate test evidence, known limits and recovery capability.

### 10.5 Module definition of done
A module is complete only when:
1. Approved scope and business rules exist.
2. Schema and reviewed migrations are reproducible.
3. Tenant and actor context are trusted and enforced.
4. Server-side permissions and relevant RLS/grants are tested.
5. Zod validation and state-transition rules exist.
6. Critical writes are atomic, concurrency-safe and idempotent.
7. Audit attribution and immutable history are implemented.
8. Success, denial, invalid, failure, retry and concurrency tests pass.
9. UI has loading, empty, error and success states.
10. Documentation matches verified behavior.
11. Diff is reviewable, secret-free and contains no unrelated changes.
12. Owner demonstrates and accepts the module.

## 11. Delivery and implementation sequence

Implement dependency-ordered vertical slices, not the entire application in one giant task.

### Phase 0 — Blueprint and technical readiness
Reconcile this blueprint with the existing specs and decision log; inspect repository and environments read-only; finish the isolated O-013 runtime/RLS proof; verify safe migration/test workflow and environment separation.

**Exit:** blueprint accepted; blocking conflicts identified; O-013 evidence and remaining gaps documented; no unapproved environment mutation.

### Phase 1 — Secure application foundation
Next.js/TypeScript scaffold; lint/format/typecheck/tests; environment validation; Supabase Auth; Owner bootstrap; profiles; organizations/membership/tenant context; RBAC; audit; idempotency; runtime DB access; foundational RLS/grants; responsive application shell with locale/theme infrastructure.

**Exit:** Owner can sign in; unauthenticated/inactive users denied; tenant isolation and permission tests pass; no public staff signup; migrations reproducible; secrets server-only.

### Phase 2 — Organization settings, catalogue and packaging
Organization settings, currency/timezone, one main location, brands/fragrances/attributes/segments/variants/SKUs/prices/archive, packaging supplies/designs/compatibility.

### Phase 3 — Suppliers, purchasing, FX and receiving
Supplier records, POs, invoices, partial receipts, manual FX proposal/approval, obligations, supplier deposits/partial/multiple payment allocations and stock-lot posting. Final landed cost behavior waits on O-001/O-002 and direct receipt behavior waits on O-017.

### Phase 4 — Inventory and bottle tracking
Ledger, lots, reservations, counts, adjustments, transfers, quarantine, physical bottle identity/allocation/ML. Until stock threshold/basis is configured, Owner/Administrator approval only.

### Phase 5 — Decant production and costing
Batches, actual liquid/packaging inputs, accepted/rejected outputs, wastage and cost trace. Costing paths affected by O-003–O-006 remain guarded until resolved.

### Phase 6 — POS and sales
Mandatory cash sessions, drawer movements, closing reconciliation, sale snapshots, stock/payment linkage. Cash variance approval details wait on O-026.

### Phase 7 — Orders, payments and fulfillment
Social orders, reservations, revision history, partial shipments, evidence/verification, COD/remittance, refunds, complaints, returns/quarantine and replacement. Reservation edge cases wait on O-008; payment/provider details wait on O-009.

### Phase 8 — Customers, expenses and finance
Customer profiles/communications/privacy, expenses and operational reconciliation. Expense posting policy waits on O-010; formal accounting recognition/chart of accounts/statutory reporting waits on O-027.

### Phase 9 — Bundles and promotions
Component bundle definitions, snapshots, availability and COGS; campaign draft/preview. Pre-packed stock remains disabled until O-021; campaign activation/automatic application remains disabled until O-018–O-020.

### Phase 10 — Reporting and operational hardening
Role-scoped reports/exports, performance, accessibility, monitoring, security scans, backup/restore rehearsal, import rehearsal, staff training and SaaS architecture review.

**Production release gate:** separate production Supabase project; migrations reviewed and rehearsed; tenant/RLS/auth/RBAC/approval tests pass; stock/payment/idempotency/concurrency tests pass; backup/restore evidence exists; monitoring and incident runbooks exist; Owner explicitly approves production deployment.

Every phase follows: define scope/dependencies/OPEN items → implement one vertical slice → test success/denial/failure/retry/concurrency → review migration and diff → update docs → demonstrate → Owner accepts before next major slice.

## 12. Git, documentation and change control

- Use task branches and meaningful commits; never force-push.
- Stage named files only; never use `git add .` or `git add -A`.
- Never commit `.env`, secrets, customer/payment data, build output or backups.
- Preserve the legacy PRD and ERD as historical references; current specifications govern.
- Keep this blueprint and affected specifications synchronized when an approved decision changes.
- Each implementation task states scope, target files, dependencies, OPEN decisions, environment, tests and acceptance criteria.
- Codex inspects current branch/worktree and relevant docs before edits; implements one vertical slice; tests; reviews diff; reports exact files, commands/results, migration impact and known gaps.
- No production data/migrations, paid services, external integration, DNS changes, destructive migration or production deployment without explicit Owner approval.

## 13. Initial release acceptance

The internal release is accepted only when the Owner can securely operate the real business through the system and the following are demonstrated:
- Catalogue and SKU distinctions are correct.
- Purchasing, FX evidence, receipts, supplier balances and inventory lots reconcile.
- Physical bottles and decant production are traceable.
- Inventory cannot be oversold or silently altered.
- POS cash sessions, sales, orders, shipments and payments reconcile.
- Refund, return, COD and remittance controls work.
- Expenses and role-scoped reporting work within approved policy.
- Sensitive actions are authorized, independently approved where required and audited.
- Tenant isolation is demonstrated across database, APIs, files, exports and background operations.
- Migrations bootstrap a clean environment and can be safely promoted.
- Backup restoration and operational recovery are rehearsed.
- English/Myanmar and Light/Dark/System preferences work consistently.
- Critical workflows have passing automated tests and Owner acceptance.

A visual dashboard alone is not an accepted release. A passing local test suite alone is not an accepted production release.

## 14. Canonical documents

This blueprint is the consolidated implementation map. Detailed specifications remain canonical for their respective subjects and must be read before implementing them:

- `README.md` — document authority and map.
- `FOUNDER_CONTEXT.md` and `PROJECT_HISTORY.md` — collaboration and business context.
- `DECISIONS_LOG.md` — approved decisions and OPEN register.
- `PRODUCT_REQUIREMENTS.md` — product scope and acceptance.
- `BUSINESS_WORKFLOWS.md` — operational state transitions.
- `MODULE_SPECIFICATIONS.md` — module ownership, dependencies and acceptance.
- `ARCHITECTURE.md` and `SAAS_MULTI_TENANCY.md` — application and tenant architecture.
- `DATABASE_DESIGN.md` — detailed entities, relationships, constraints and indexes.
- `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `RBAC_SPECIFICATION.md`, `APPROVAL_WORKFLOWS.md` — security and authority.
- `DECANT_COSTING.md` — FX, landed cost, bottle and batch costing.
- `TESTING_STRATEGY.md` and `DEPLOYMENT_GUIDE.md` — quality and operations.
- `IMPLEMENTATION_PLAN.md` and `CODEX_GUIDE.md` — delivery execution.

When a detailed document and this summary differ, apply the authority hierarchy in Section 2.1, stop on a material conflict, and update the affected documents together after Owner resolution.

## 15. OPEN decisions and implementation gates

The following are intentionally unresolved in `DECISIONS_LOG.md`. They are not silently approved by this blueprint:

- **O-001/O-002:** shared landed-cost allocation, recoverable tax, supplier credits and related treatment.
- **O-003:** bottle presentation cost and residual bottle value in source-liquid costing.
- **O-004:** normal/abnormal wastage and fill tolerance.
- **O-005:** labor and overhead inclusion in production cost.
- **O-006:** MMK precision and rounding rules.
- **O-007:** return costing, supplier claims and write-off accounting.
- **O-008:** reservation reminders, extension limits and repeated expiry behavior.
- **O-009:** payment methods/providers/fees, overpayment, deposit allocation and settlement accounting.
- **O-010:** expense approval authority and posting delegation.
- **O-011:** numeric stock-adjustment threshold, measurement basis and scope.
- **O-012:** MFA enrollment/recovery/enforcement and staff invitation details.
- **O-013:** exact Drizzle/pooler/runtime role/RLS/grant proof. Remote pooler tenant-isolation smoke test passed; authenticated Supabase Data API/JWT proof remains outstanding.
- **O-015:** customer data retention, deletion and anonymization.
- **O-016:** backup frequency, RPO/RTO, retention, encryption, access separation and restore policy.
- **O-017:** direct goods receipts without a purchase order.
- **O-018:** campaign authority and activation.
- **O-019:** campaign stacking, eligibility and usage limits.
- **O-020:** minimum margin and incomplete-cost behavior for promotions.
- **O-021:** pre-packed bundle inventory.
- **O-022:** actual packaging designs, compatibility and sourcing.
- **O-023:** markup and target-margin policy.
- **O-024:** any narrow future self-approval exception; default is no self-approval.
- **O-026:** cash variance approval, denomination detail and close corrections.
- **O-027:** formal revenue recognition, chart of accounts and statutory reporting.

**Resolved items:** O-014 cash sessions is resolved by D-030. O-025 adjustment independence is resolved by D-035; older references describing O-025 as open are superseded. D-047 establishes the 24-hour default reservation and extension workflow, while O-008 retains the remaining expiry edge cases. D-043/D-044 allow screenshot evidence for initial verification but do not equate it with settlement.

Where an OPEN decision affects a workflow, implement safe foundations and capture/preview states, but block irreversible posting or activation that would require guessing the policy. Ask the Owner one focused question when that decision becomes the next implementation blocker.

---

**End of authoritative foundation blueprint.**
