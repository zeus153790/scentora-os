# Scentora OS — Business Workflows

**Status:** Draft baseline. OPEN items must not be guessed by implementation.

## 1. Catalogue
Create brand, fragrance and each stock-managed variant separately. Each variant has unique SKU, nominal volume, variant type, packaging and condition. Maintain MMK price history. Retail bottles, tester bottles and decant sizes are separate SKUs. Archive referenced records instead of deleting them.

## 2. Purchasing and receiving
1. Select/create supplier and create purchase order with supplier currency, lines and quoted costs.
2. Purchase order does not affect stock.
3. On arrival, create goods receipt; record received, accepted and rejected quantities, condition and invoice evidence.
4. Capture manual applied FX using goods-receipt date, MMK per one foreign-currency unit.
5. Manager-entered FX remains pending until Owner/Administrator approval.
6. Post atomically: accepted quantities create stock lots and receipt movements; rejected quantities remain unavailable.
7. Posted receipts are immutable; corrections use reversals.

OPEN: shared freight/customs allocation, recoverable tax, supplier credits, direct receipts without purchase orders.

## 3. Inventory and bottle allocation
Stock on hand derives from posted movements. Reservations remain physically on hand but unavailable for another order. Quarantined, rejected and damaged stock is unavailable. A physical bottle allocated as a decant source cannot also be available for full-bottle sale. Track initial usable ml, remaining ml, consumption and wastage. Remaining ml cannot become negative.

## 4. Decant production
1. Start draft batch and select eligible decant-source bottle.
2. Verify sufficient remaining ml and packaging stock.
3. Select output SKU(s).
4. Record actual liquid dispensed, accepted/rejected units and wastage.
5. Review cost allocation.
6. Complete atomically: consume liquid and packaging, record wastage, create finished stock for accepted units only.
7. Completed batches are immutable; corrections use reversal/rework.

OPEN: fill tolerance, normal/abnormal wastage, rounding, labor/overhead inclusion and multi-source batches. Until decided, capture measurements and prevent automatic approval of out-of-policy batches.

## 5. Sales and orders
Channels include POS/walk-in, Facebook, Messenger, TikTok, Telegram and configurable sources.

Suggested lifecycle: Draft/Inquiry → Confirmed → Reserved → Preparing → Dispatched/Ready for pickup → Delivered/Collected → Completed. Cancellation is a separate allowed transition.

Create order lines with description, SKU, unit-price and discount snapshots. Check availability and reserve stock at the approved transition. Every discretionary discount requires Owner/Administrator approval before commitment. Record payment state separately from fulfillment. Post stock consumption and sale/COGS at the approved completion point. Cancellation releases reservations.

OPEN: reservation expiry, deposit requirement and exact sale-posting event for COD.

## 6. Payments and COD
Record amount, currency, method, reference, received timestamp, actor and order allocation. Support partial payments and deposits. An order is not fully paid until allocations cover the amount due. COD remains due until collection/remittance is recorded; delivery status alone is not payment. Never store card credentials or wallet secrets.

OPEN: exact payment-method list, deposit rules, COD settlement and courier-fee treatment.

## 7. Refunds and returns
Create request referencing original order/payment, amount and reason. Owner/Administrator must approve every refund regardless of amount. Validate remaining refundable balance before posting. Inspect returned goods separately; restock only after inspection approval, otherwise quarantine or write off. Link refund, return inspection and stock movement without conflating them.

## 8. Stock counts and adjustments
Create count session and expected-quantity snapshot. Record counted quantities and evidence. Variance is a proposed adjustment, not an overwrite. Inventory Staff submit requests. Manager approval is disabled until the Owner configures a threshold and measurement basis; once configured, Manager may approve eligible within-threshold adjustments. Whether Manager approval must be independent of the request, count, or preparation remains OPEN (O-025). Above threshold requires Owner/Administrator. Posting creates immutable movements.

## 9. Expenses and reports
Expense drafts record category, amount, currency, date and evidence. Posting requires approved expense policy. Reports distinguish gross/net sales, discounts, refunds, COGS, gross profit, operating expenses, delivery costs/subsidies and payment fees. Never label gross profit as net profit.

OPEN: expense approval limits and posting delegation; whether an Owner or Administrator may approve their own discretionary-discount or refund request (O-024).

## 10. Exception rules
Retries must not duplicate receipts, sales, payments or batches. Concurrent reservations must not oversell. Posted records are not destructively edited. Missing FX approval blocks receipt posting. Missing cost inputs are incomplete, never fabricated.


---

## Merchandising, packaging, bundles and campaigns

### Fragrance segments and packaging
- Assign each fragrance an editable segment: UAE, Designer, Niche or Ultra-niche; this is not a technical fragrance attribute.
- Launch decants are limited to 2ML, 5ML, 10ML and 30ML. Reject other sizes server-side.
- A fragrance/size can have multiple packaging variants. Each has its own SKU, MMK price, packaging supply consumption and cost snapshot.
- Configure actual bottle designs and size compatibility from sourced packaging. Record actual packaging consumed and rejected/damaged packaging separately.

### Discovery bundles
- A bundle is a configurable offer composed of explicit component SKUs and quantities; it can combine fragrances, sizes and packaging.
- Reserve every component in one transaction or none. Sale posting consumes each component from its own stock lot and preserves component-level COGS. Cancellation releases all component reservations.
- Snapshot composition and price on orders. Refunds/returns link to original component allocations.
- Pre-packed bundle inventory is OPEN (O-021); do not implement before approval.

### Promotions
- Planned mechanics: fixed amount off, percentage off, fixed bundle price, buy-X-get-Y, gift/sample with qualifying purchase, flash sales and seasonal campaigns.
- Store schedule, eligible SKUs/segments, exclusions, mechanics, minimum purchase, limits, creator, approver and timestamps.
- Preserve original price, discount, final price and campaign reference on orders.
- Preview expected net sales, estimated COGS and gross profit; flag incomplete costs. Numerical margin floor is not approved.
- Campaign approval/activation, stacking and usage limits are OPEN (O-018 to O-020). Until approved, draft/preview only; no production activation or automatic application. Campaigns cannot bypass Owner/Admin discretionary-discount approval.
- Reports by segment, size, packaging, bundle and campaign remain subject to Accountant restrictions.


---

## Founder-approved additional operational rules — 30 November 2026

- **Cash sessions:** Required for POS. Staff open and close sessions; record opening float, all drawer movements, expected close, counted close, variance, reason and actor. Detailed variance approval/denomination policy remains OPEN (O-026).
- **Locations:** One main location initially; database and inventory services must support multiple locations later.
- **Negative stock:** Block in normal operations, enforced server-side and transactionally.
- **Archival:** Archive products and suppliers; preserve historical references and transactions.
- **Supplier payments:** Support deposits, partial payments and multiple payments, each separately recorded and allocated to supplier obligations. Do not double-count acquisition cost.
- **Stock adjustment approval:** Requester, counter, preparer and approver are independent. Manager may approve within Owner-configured threshold only. Until threshold/basis configured, Owner/Administrator approval is required.
- **SaaS direction:** The first tenant is Scentora by Zeus. Future independent fragrance/decant businesses may subscribe monthly. Tenant isolation is foundational; public signup/billing remains deferred.

All prior Sales & Orders decisions remain active. See SAAS_MULTI_TENANCY.md, APPROVAL_WORKFLOWS.md and DECISIONS_LOG.md.
