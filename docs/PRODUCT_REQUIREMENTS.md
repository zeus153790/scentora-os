# Scentora OS — Product Requirements

**Status:** Draft baseline for Owner review.

## Objective
Internal system of record for Scentora by Zeus, covering catalogue, procurement, inventory, decant production, sales, payments, expenses and reporting. Accuracy of stock, money and permissions takes priority over feature count.

## Approved business context
- Decants first; full retail and tester bottles as sourcing allows.
- Myanmar market; MMK base and customer-facing sales currency.
- Supplier currencies: USD, THB, SGD, CNY and EUR.
- Online/social-commerce first, with POS and walk-in support.
- One business and one location for v1.
- Internal-only v1; no public storefront or customer portal.
- Desktop and mobile browser support.
- Owner may be the only user at launch.

## V1 capabilities
1. Owner authentication and individual staff accounts when hired.
2. Roles, granular permissions and audited user-level overrides.
3. Brands, fragrances, variants, SKUs and MMK price history.
4. Suppliers, purchase orders, partial receipts and invoice evidence.
5. Manual FX entry/approval and immutable MMK cost snapshots.
6. Stock lots, immutable movement ledger, reservations and counts.
7. Physical bottle tracking, decant-source allocation and remaining ml.
8. Decant batches, packaging consumption, actual liquid usage, accepted/rejected output and wastage.
9. POS/social orders with independent order, payment and fulfillment states.
10. Payments, deposits, COD collection and approved refunds.
11. Expenses, basic reports and audit history.
12. Permission-scoped exports.

## Core constraints
- Retail bottles, tester bottles and decants are distinct variants.
- Packaging, condition and availability are separate dimensions.
- Purchase orders do not create stock; posted accepted goods receipts do.
- A bottle allocated to decanting cannot remain available for full-bottle sale.
- Reservations reduce available stock, not physical on-hand stock.
- Posted inventory and financial events are immutable; corrections use reversals.
- Money, FX and ml use exact decimal-safe values, never floating-point as source of truth.
- Discretionary discounts and all refunds require Owner/Administrator approval.
- Manager stock-adjustment approvals remain disabled until the Owner configures a threshold and measurement basis.
- Accountant access is limited to bookkeeping/reconciliation; sensitive customer and commercial data is denied by default.

## V1 exclusions
Defer public storefront, customer accounts, loyalty, multi-branch, native apps, courier automation, advanced marketing automation, AI forecasting, automatic FX application and crypto/P2P trading.

## First-release acceptance
- Owner can sign in; unauthenticated/inactive users are denied.
- Retail/tester/decant variants cannot be confused.
- Goods receipt posting preserves approved FX and cost evidence.
- Stock reconciles to posted movements.
- Source bottle allocation prevents double-selling.
- Decant completion atomically consumes inputs and creates accepted output stock.
- Sales use historical cost allocations for COGS.
- Discount, refund and stock-approval rules are enforced server-side.
- Accountant restrictions are tested through API/server requests and exports.
- Critical workflows have transaction, authorization, retry and concurrency tests.
- A clean development database can be built from committed migrations.

## Related documents
See BUSINESS_WORKFLOWS.md, DATABASE_DESIGN.md, DECANT_COSTING.md, SECURITY_ARCHITECTURE.md, CODEX_GUIDE.md, IMPLEMENTATION_PLAN.md and DECISIONS_LOG.md.
