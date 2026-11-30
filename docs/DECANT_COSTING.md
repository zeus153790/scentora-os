# Scentora OS — Decant Costing Specification

**Status:** Initial policy baseline; FX permissions approved, costing decisions remain open  
**Base/reporting currency:** MMK  
**Scope:** Supplier acquisition cost, inventory valuation, decant production cost, and gross margin.

This is the initial operational costing design, not statutory accounting or tax advice. Open decisions at the end require owner approval before production costing is enabled.

## 1. Approved currency and FX policy

### Approved v1 settings

- Base and reporting currency: **MMK**.
- Customer-facing sales and POS prices: **MMK**.
- Supported supplier purchase currencies: **USD, THB, SGD, CNY, EUR** (ISO 4217 codes).
- Applied purchase-costing FX method: **manual entry**. The manually entered and approved rate is authoritative.
- Purchase-costing FX effective date: **goods receipt date**.
- Rate direction: **MMK per 1 unit of foreign currency**.
- Preserve original invoice amount/currency and the applied FX snapshot, including rate, effective date, source/evidence, entered_by, approved_by where required, and captured_at.
- MMK transactions use rate 1 and original amount equals MMK amount.
- A posted receipt's applied rate and MMK stock cost are immutable. Corrections require a reversal/correction workflow.
- Never rewrite historic inventory cost, COGS, or completed batch cost because the exchange rate changes later.

### Binance P2P as an indicative reference (not automatic costing)

Myanmar FX rates can move frequently, so Scentora may provide a Binance P2P reference quote to help the operator choose a manual rate.

- The intended reference market is **USDT/MMK**. USDT is a crypto asset, so this is an indicative market reference and must not be described as an official USD/MMK bank rate.
- If quote retrieval is implemented, display the quote side (buy/sell USDT), rate, observation/fetch timestamp, and available payment-method/ad-limit context.
- Binance P2P prices are user advertisements and can differ by merchant, payment method, trade size, and availability. A quote is not a guaranteed executable rate.
- A permitted user must review the reference and manually enter/confirm the actual MMK-per-invoice-currency rate used for costing. The applied rate remains MANUAL; optionally link the supporting quote observation.
- Never automatically copy a live P2P quote into a goods receipt, and never change an already-posted rate when the market moves.
- If the reference feed is unavailable or unsuitable, manual rate entry must continue to work. Allow a note or source attachment as evidence.

### Staff permissions

- Owner and Administrator can enter and approve applied purchase FX rates.
- Manager can enter a proposed rate, but cannot approve it; an Owner or Administrator must approve it before the receipt can be posted.
- All other staff can view approved rates and reference observations only.
- Keep rate entry and approval as separate permissions and audit the entering user, approving user, rate, receipt date, evidence, and timestamps.
- A receipt with a pending required approval cannot be posted.
- Do not collect Binance credentials or implement crypto/P2P order placement for this feature.

Binance currently describes public P2P quote/ad-list queries in its P2P Skills Hub, but this does not guarantee a stable, generally supported integration contract. Verify endpoint availability for MMK, terms, rate limits, and payload behavior before implementing the optional reference feed.

## 2. Supplier purchase and landed cost

For each purchase and goods receipt, retain:
- Supplier invoice currency and original line amounts.
- Ordered, received, accepted, and rejected quantities.
- Original unit price, discount, tax, freight, insurance, customs, brokerage, and directly attributable charges.
- FX rate snapshot and resulting MMK amounts.
- Supplier invoice and supporting-document references.

A purchase order does not create stock. Accepted goods receipt quantities create stock lots. Rejected quantities must not enter available stock.

Conceptual conversion:

    amount_mmk = amount_foreign × fx_rate_mmk_per_foreign_unit

For MMK-origin amounts:

    amount_mmk = amount_original

Conceptual landed acquisition cost:

    total_landed_cost_mmk
      = eligible item costs
      + eligible directly attributable charges
      - eligible discounts

Allocate shared freight/customs/insurance using a documented basis appropriate to the charge (for example, item value, quantity, weight, or volume). Do not assume one allocation basis fits every charge.

    landed_unit_cost_mmk
      = allocated_landed_cost_mmk / accepted_sellable_quantity

The final treatment of recoverable tax, rejected stock, supplier credits, and import charges must be confirmed with the business's accountant.

## 3. FX settlement differences

The rate used when inventory/payables are recognized may differ from the rate used when the supplier is paid.

- Preserve the original receipt FX snapshot and MMK stock-lot cost.
- Record supplier payment currency, original payment amount, payment FX snapshot, and MMK cash/bank equivalent.
- Record realized FX gain/loss separately according to the approved accounting treatment.
- Do not push later settlement FX differences back into historical stock lots or completed decant batches.
- Support partial supplier payments and reconciliation against the payable balance.
- Bank transfer fees and other settlement charges must be separately identifiable.

Exact journal-entry treatment should be reviewed with an accountant before financial statements are relied upon.

## 4. FIFO stock cost layers

Proposed default: FIFO for eligible stock lots of the same variant and location.

- Each accepted receipt creates an immutable stock lot with MMK unit cost.
- Sales and production consume eligible lots oldest-first.
- Each allocation stores quantity and MMK unit-cost snapshot.
- COGS comes from the historical allocation, not current catalogue cost or current FX.
- Where practical, reservations allocate specific lots to prevent duplicate promises.
- Returns should retain traceability to the original sale allocation when inspected and accepted back into sellable stock.
- Corrections use reversal and replacement entries; never edit posted cost layers.

## 5. Source-bottle and liquid cost

A bottle allocated as a decant source cannot also be available for full-bottle sale.

Track each physical source bottle:
- Product variant and receipt lot.
- Unique internal bottle/unit code.
- Landed bottle cost in MMK.
- Initial usable liquid volume in ml.
- Remaining liquid in ml.
- Actual ml consumed by each batch.
- Wastage, damage, and write-off history.

Provisional liquid cost formula:

    liquid_cost_per_ml_mmk
      = source_bottle_landed_cost_mmk / initial_usable_liquid_ml

This provisional method assumes the full landed bottle cost is assigned to the liquid. The owner must decide whether retail/tester presentation, packaging, and any residual bottle value should be treated differently. Retail and tester units may have different costs and must retain separate lot costs.

When a bottle is used across multiple batches, each batch consumes actual measured ml and inherits the source unit's MMK cost per ml. Remaining ml is reduced atomically.

## 6. Decant batch cost

Each completed batch records:
- Perfume liquid consumed in ml and its MMK cost.
- Atomizers/bottles, sprayers, caps, labels, seals, and packaging consumed.
- Direct labor only if the owner approves including it in product cost.
- Other directly attributable approved costs.
- Measured wastage and reason.

    batch_direct_cost_mmk
      = liquid_input_cost_mmk
      + packaging_input_cost_mmk
      + other_approved_direct_costs_mmk

Any foreign-currency input is converted using its recorded FX snapshot. Batch cost and finished stock-lot cost are in MMK.

### Yield and output

For each output SKU, record nominal fill size (such as 5 ml or 10 ml), units attempted, accepted and rejected, actual liquid dispensed, remaining source liquid, and measured wastage.

- Only accepted units create sellable finished-decant stock.
- Rejected units and damaged packaging are separately recorded and are not sellable as accepted stock.
- Do not calculate yield only from theoretical bottle volume.
- Wastage must be explicit. Normal production loss and abnormal loss should be distinguishable under the approved policy.
- For multi-size batches, allocate liquid cost by actual ml consumed per SKU, packaging cost to the SKU/unit that consumed it, and shared costs using a documented basis. Do not allocate all costs by unit count when fill sizes differ.

## 7. Finished-decant unit cost

For a single-SKU batch:

    finished_unit_cost_mmk
      = allocated_batch_cost_mmk / accepted_output_units

For multi-SKU batches:
1. Allocate liquid cost using actual ml consumed by each SKU.
2. Allocate packaging cost to the SKU/unit that consumed it.
3. Allocate shared approved costs using the documented basis.
4. Divide each SKU's allocated cost by its accepted output units.

Retain full precision in database calculations and round only at approved currency display/posting boundaries. The resulting finished-decant stock lot stores MMK unit cost and source batch reference. Later supplier prices or FX changes must not alter it.

## 8. Gross margin and profit reporting

For an MMK sale line:

    net_sales_mmk
      = line_revenue_mmk - line_discount_mmk - allocated_line_refund_mmk

    gross_profit_mmk
      = net_sales_mmk - cogs_mmk

    gross_margin_percent
      = (gross_profit_mmk / net_sales_mmk) × 100

If net sales is zero, margin percentage is not applicable.

For full-bottle sales, COGS comes from the bottle's historical stock-lot/unit allocation. For decant sales, COGS comes from the finished-decant lot allocation.

Gross profit is not net profit. Management reports must separately account for operating expenses, payment fees, delivery/courier costs and subsidies, marketing, refunds, and other overheads.

## 9. Returns, write-offs, and corrections

- A returned bottle or decant is not automatically sellable.
- Record inspection result and condition.
- Accepted returns are restored through a traceable inventory movement and cost basis tied to the original sale allocation where feasible.
- Unusable returns are quarantined or written off through an approved movement.
- Spills, breakage, evaporation beyond approved tolerance, and production defects require reason-coded wastage/write-off records.
- Never edit posted batch cost or historical COGS; use reversal/rework and adjustment records.

## 10. Required data captured

As applicable, retain:
- Original amount, ISO currency code, FX rate to MMK, rate direction, effective date, source/type, entered_by, approved_by, captured_at, and MMK equivalent.
- Supplier invoice reference and landed-cost components/allocation basis.
- Source stock lot and physical bottle identity.
- Actual ml consumed, output SKU, accepted/rejected units, and wastage.
- Cost allocation method, immutable unit-cost snapshots, sale allocation, COGS, and return/reversal references.

Use PostgreSQL NUMERIC for money, FX rates, ml, and cost-per-ml. Never use floating-point types for these values.

## 11. Decisions required before production costing

1. Approved for v1: supplier currencies USD, THB, SGD, CNY, EUR; manual applied rate; goods-receipt effective date; rate direction MMK per one foreign-currency unit.
2. **Resolved for v1:** Owner and Administrator may enter and approve; Manager may enter proposed rates but cannot approve; other staff are view-only. A Manager-entered rate requires Owner/Administrator approval before receipt posting.
3. Verify whether Binance P2P exposes a usable USDT/MMK quote in the target market and confirm endpoint stability, terms, and filters before implementing the optional reference feed. The feed must remain non-authoritative.
4. Landed-cost allocation basis for shared freight, customs, and fees.
5. Treatment of recoverable taxes and supplier credits.
6. Whether bottle packaging/presentation cost is included in source-liquid cost and how residual bottle value is treated.
7. Normal versus abnormal wastage and acceptable fill tolerance.
8. Whether labor and overhead are included in batch cost.
9. MMK rounding precision for posted values and customer prices.
10. Return costing and supplier rejection/claim treatment.

Until these are approved, the system may capture the required evidence, but it must not invent FX rates, cost allocations, or accounting treatment.


---

## Packaging-specific and bundle costing

- Each packaging option is a distinct decant SKU. Record packaging inputs and actual quantities consumed.
- Decant cost includes source liquid and selected packaging components according to approved costing policy. Keep liquid and packaging costs separately traceable; never assume luxury and basic packaging have equal cost.
- Packaging cost must come from received stock-lot costs or approved supplier evidence. Never invent costs or markup.
- Bundle COGS is the sum of actual component stock-lot allocations, not an invented average. Bundle discounts affect net sales, not historical component costs.
- Free samples/gifts still consume stock and incur cost; record them against the order/campaign.
- Campaign preview may estimate gross profit only when required costs are known; flag incomplete costs. Margin floors and loss-leading policy remain OPEN.


## 11. Founder-approved operational additions
- Supplier payments must support deposits, partial payments and multiple payments. Model each payment separately and allocate it against supplier obligations; preserve unapplied amounts and outstanding balances. Recording a payment must not duplicate purchase cost or inventory value.
- One main inventory location is used initially, but the database design must support multiple tenant-owned locations in future.
- Manual FX remains authoritative and immutable after receipt posting. Supplier settlement FX differences must not rewrite historical stock-lot cost.
- Costing policy OPEN items remain unresolved: shared landed-cost allocation, recoverable tax, source bottle residual value, wastage/fill tolerance, labor/overhead and rounding. Do not claim final margin/profit while required cost inputs are incomplete.
