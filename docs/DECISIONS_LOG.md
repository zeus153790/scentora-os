# Scentora OS — Owner Decisions Log

This is the source of truth for approved and unresolved business decisions.

Status: APPROVED means explicitly accepted by Owner; PROPOSED means recommendation only; OPEN requires a decision; DEFERRED is intentionally out of v1.

## 1. Approved

| ID | Area | Decision |
|---|---|---|
| D-001 | Product | Internal operations system for Scentora by Zeus |
| D-002 | Scope | One business and one operating location for v1 |
| D-003 | Sales | Social-commerce/online-first plus POS and walk-in |
| D-004 | Currency | MMK base and customer-facing sales currency |
| D-005 | Supplier currencies | USD, THB, SGD, CNY and EUR |
| D-006 | FX | Manual applied rate, goods-receipt date, MMK per foreign-currency unit |
| D-007 | FX permissions | Owner/Admin enter and approve; Manager proposes only; others view-only |
| D-008 | FX reference | Binance P2P USDT/MMK indicative only; never auto-applied |
| D-009 | RBAC | Multiple roles and per-user ALLOW/DENY; DENY wins; deny by default |
| D-010 | Discounts | Every discretionary discount requires Owner/Admin approval |
| D-011 | Refunds | Every refund requires Owner/Admin approval regardless of amount |
| D-012 | Stock adjustments | Manager threshold approval; above threshold Owner/Admin |
| D-013 | Stock threshold | Until Owner sets threshold and measurement basis, all adjustments require Owner/Admin |
| D-014 | Accountant | Restricted bookkeeping/reconciliation; sensitive customer/commercial data denied by default |
| D-015 | Launch staffing | Owner may be sole user; no dummy staff accounts |
| D-016 | Stack | Next.js, TypeScript, Supabase PostgreSQL/Auth/Storage, Drizzle, Zod, Tailwind, shadcn/ui, Vercel, GitHub |
| D-017 | Architecture | Modular monolith; PostgreSQL single source of truth |
| D-018 | Domain | Preserve www.nexamint.tech; Scentora app uses scentora.nexamint.tech |
| D-019 | History | Posted inventory/financial records immutable; corrections via reversals |
| D-020 | Precision | Exact decimal-safe values for money, FX and ml; no floating-point source of truth |
| D-021 | Catalogue | Initial decant sizes exactly 2ML, 5ML, 10ML and 30ML; more sizes require Owner decision |
| D-022 | Merchandising | UAE, Designer, Niche and Ultra-niche are editable Scentora market segments, not universal technical categories |
| D-023 | Packaging | Same fragrance/size may have multiple packaging SKUs with separate costs and MMK prices |
| D-024 | Bundles | Discovery bundles combine component SKUs; component stock and COGS remain traceable |
| D-025 | Promotions | Support configurable campaigns subject to discount approval safeguards |
| D-026 | Assortment | UAE and Designer are initial priorities based on Owner's Myanmar-market observation; validate with sales data |

## 2. Proposed recommendations — not approved

| ID | Area | Recommendation |
|---|---|---|
| P-001 | Costing | FIFO cost layers for eligible lots |
| P-002 | Returns | Returned goods require inspection; no automatic restock |
| P-003 | V1 | Defer storefront, loyalty, multi-branch, native apps and courier automation |
| P-004 | Environments | Separate development/preview and production Supabase projects |

## 3. Open decisions

| ID | Area | Decision needed |
|---|---|---|
| O-001 | Landed cost | Allocation basis for shared freight, customs, insurance and fees |
| O-002 | Tax | Recoverable tax and supplier-credit treatment |
| O-003 | Bottle cost | Bottle presentation/packaging inclusion and residual value |
| O-004 | Decant | Normal/abnormal wastage and fill tolerance |
| O-005 | Decant | Whether labor and overhead enter batch cost |
| O-006 | Money | MMK precision and rounding boundaries |
| O-007 | Returns | Return costing and supplier rejection/claim treatment |
| O-008 | Orders | Reservation expiry and cancellation |
| O-009 | Payments | Payment methods, deposits, COD settlement and courier-fee treatment |
| O-010 | Expenses | Expense approval and posting policy |
| O-011 | Stock | Stock-adjustment threshold and measurement basis |
| O-012 | Auth | MFA, staff invitation and account recovery |
| O-013 | Database | Drizzle connection/pooler and RLS/privileged-operation approach |
| O-014 | Operations | Cash drawer sessions in first POS release or defer |
| O-015 | Privacy | Customer data retention and deletion/anonymization |
| O-016 | Deployment | Backup frequency, recovery point and recovery time |
| O-017 | Purchasing | Allow direct goods receipts without purchase orders or not |
| O-018 | Promotions | Campaign creation, approval and activation permissions; interaction with Owner/Admin discount approval |
| O-019 | Promotions | Campaign stacking, eligibility, usage limits and per-order/customer limits |
| O-020 | Promotions | Minimum gross/contribution margin and behavior when costs are incomplete |
| O-021 | Bundles | Whether bundles may be pre-packed as stock or only composed from component inventory |
| O-022 | Packaging | Actual bottle designs, size compatibility, sourcing and acceptance standards |
| O-023 | Pricing | Initial markup/target margin by segment and packaging; no margin percentage approved |
| O-024 | Approvals | Whether an Owner or Administrator may approve their own discretionary-discount or refund request |
| O-025 | Stock | Whether Manager approval of an eligible within-threshold adjustment must be independent of the request, count, or preparation |

## 4. Deferred
Public storefront/customer accounts; loyalty; multi-branch; native apps; courier automation; automatic FX application or crypto trading; advanced accounting/general ledger; marketing automation and customer segmentation.

## 5. Change control
Record new Owner decisions here, update every affected specification, check for conflicts and only then implement. Never change an approved decision based on developer or AI assumption.
