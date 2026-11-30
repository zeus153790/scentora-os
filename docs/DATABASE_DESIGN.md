# Scentora OS — Database Design Specification

**Status:** Initial logical design baseline  
**Database:** Supabase PostgreSQL  
**Schema management:** Drizzle ORM / Drizzle Kit migrations  
**Scope:** Single Scentora business, one operating location for v1; multi-branch is out of scope.

This document defines the logical data model and integrity rules. It is not yet a production SQL migration. Exact column types, indexes, constraints, RLS policies, and migration ordering must be translated into reviewed Drizzle migrations before application implementation.

## 1. Database design principles

1. PostgreSQL is the single source of truth.
2. Use UUID primary keys for business entities; use stable unique text keys for permission codes, SKU, and other human-facing identifiers.
3. Use `NUMERIC` for money, millilitres, percentages, and other quantities requiring exact decimal arithmetic. Never use binary floating-point for money or stock.
4. Store currency explicitly on monetary records. **MMK is the approved base/reporting currency.** Sales prices, POS totals, dashboards, and management reports use MMK. Supplier purchases may use supported foreign currencies. Preserve original transaction amounts/currency and an immutable approved FX-rate snapshot plus MMK equivalent wherever conversion is required.
5. Store timestamps as timezone-aware values (`timestamptz`) in UTC; render them in the configured business timezone.
6. Use foreign keys, check constraints, unique constraints, and indexes for integrity—not only application validation.
7. Operational history is append-only where it represents a completed financial or inventory event. Correct mistakes with reversal/correction records, not destructive edits.
8. Use soft archival for catalogue/master records where historical documents still refer to them. Do not soft-delete or hard-delete posted financial/inventory transactions.
9. Every business transaction records its creator/actor and timestamps. Audit important changes separately.
10. All multi-step stock and money operations must be atomic and concurrency-safe.

## 2. Domain map

The schema is organized into these domains:

- Identity and RBAC
- Catalogue and product variants
- Suppliers and procurement
- Inventory, stock lots, and movement ledger
- Decant production and costing
- Customers, sales, and orders
- Payments, refunds, and fulfillment
- Expenses and financial reporting
- Audit and application settings

## 3. Identity and RBAC

Supabase Auth owns credentials and authentication identities. Application profile and authorization data live in the application schema.

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `profiles` | `user_id` PK/FK to `auth.users.id`, display name, phone, active status, created_at, updated_at | Staff profile; never stores passwords |
| `roles` | id, stable key, name, description, is_system_role, is_active | Owner, Administrator, Manager, Sales Staff, Inventory Staff, Accountant, Fulfillment Staff, plus approved custom roles |
| `permissions` | id, unique permission_key, domain, description | Granular capabilities such as `sales.create` |
| `user_roles` | user_id, role_id, assigned_by, assigned_at, revoked_at, expires_at | Multiple active roles per user |
| `role_permissions` | role_id, permission_id, granted_by, granted_at | Grants permissions to roles |
| `user_permission_overrides` | id, user_id, permission_id, effect (`ALLOW` or `DENY`), reason, created_by, created_at, expires_at, revoked_at | Per-user exception to role-derived permissions; preserves history |

### Integrity and behavior

- Unique `(user_id, role_id)` assignment; retain revocation history or use assignment history records rather than silently reusing a revoked row.
- Unique role key and permission key.
- Combined RBAC model is approved: a user may have multiple active roles and may also have direct per-user permission overrides (`ALLOW` or `DENY`).
- Resolve effective permissions in this order: start with the union of grants from all active roles; apply active, unexpired user overrides; an explicit `DENY` overrides any role grant, while an explicit `ALLOW` grants the permission unless a higher-level account/system restriction blocks access. No matching grant means denied.
- Enforce one active override per `(user_id, permission_id)`; preserve change history through revocation/new records or a dedicated immutable change log rather than destructive replacement.
- Direct overrides require an authorized administrator/owner, a reason, actor and timestamp; protect owner-only capabilities and prevent self-escalation.
- Deny by default if authentication or permission resolution fails.
- Protect Owner role assignment and owner-only actions from self-escalation.
- Do not store permissions in user-editable profile metadata as the authorization source of truth.
- Role and permission changes must be audited and take effect promptly.

### FX-rate permissions and approval

- **Owner and Administrator:** may enter and approve manual purchase FX rates.
- **Manager:** may enter a proposed manual rate but may not approve their own or another user's rate; an Owner or Administrator must approve it before receipt posting.
- **Other staff roles:** read-only access to approved rates and reference observations; no permission to enter or approve applied rates.
- Enforce separate permission keys such as `fx_rates.view`, `fx_rates.enter`, and `fx_rates.approve`; do not rely on role names in application code.
- A rate entered by a Manager remains pending until approved by an Owner/Administrator. Goods receipt posting must be blocked while its required FX approval is pending.
- Record the entered rate, receipt effective date, source/evidence, entering user, approving user, timestamps, and any linked Binance P2P observation in the audit trail.
- Prevent self-approval for Manager-entered rates. Owner/Administrator approvals and changes must also be audited.
- Apply the same restrictions to API/server actions and database write paths; hiding UI controls is not authorization.

## 4. Approved v1 role and permission policy

The following role structure and owner decisions are approved for v1. Permission keys, not role-name checks, are the enforcement mechanism. Roles are additive under the combined RBAC model; explicit per-user DENY overrides role grants. Sensitive owner-only actions must not be granted through ordinary role assignment or direct user overrides by non-owners.

### Roles

- **Owner:** business owner; full business and security authority, including owner-only approvals and access to all reports and records.
- **Administrator:** trusted system administrator; broad operational access and the owner-approved administrative actions listed below. Cannot transfer ownership, remove the last Owner, or grant themselves Owner-only authority.
- **Manager:** day-to-day operational oversight; may approve eligible stock adjustments within the configured threshold, but cannot approve discounts, refunds, or FX rates.
- **Sales Staff:** POS and order processing with no discount approval authority.
- **Inventory Staff:** receiving, counts, decant production, and stock-adjustment requests; cannot approve their own adjustments.
- **Accountant:** restricted bookkeeping and reconciliation access only, as defined below. No broad commercial or customer-data access.
- **Fulfillment Staff:** optional future role; do not seed or assign it unless fulfillment is separated into a dedicated job.

### Approved approval rules

| Action | Sales Staff | Manager | Administrator | Owner |
|---|---|---|---|---|
| Apply/approve a discretionary sales discount | No approval; submit request | No approval | May approve | May approve |
| Approve/post a refund | No | No | May approve | May approve |
| Enter proposed manual purchase FX rate | No | Yes; proposal only | Yes | Yes |
| Approve applied purchase FX rate | No | No | Yes | Yes |
| Approve stock adjustment within configured threshold | No | Yes, if not requester/counter and policy permits | Yes | Yes |
| Approve stock adjustment above threshold | No | No | Yes | Yes |

- **Discounts:** discretionary discounts require an explicit approval by Owner or Administrator before they are committed to the order/sale. No percentage or amount allowance is delegated to Sales Staff or Manager in v1. Any automatically configured promotion must be separately defined and audited; it must not be used to bypass the approval workflow.
- **Refunds:** every refund requires Owner or Administrator approval, regardless of amount. Manager and other staff may submit a refund request and view only the information required to process their task; they cannot approve or post it.
- **Stock adjustments:** Inventory Staff may submit a reasoned adjustment request with count evidence. Manager approval is disabled until the Owner configures a threshold and measurement basis. Once configured, Manager may approve eligible within-threshold adjustments; whether the Manager must be independent of the request, count, or preparation is OPEN (O-025). Owner or Administrator approval is required above the threshold. Thresholds must support a defined quantity/value basis and applicable variance scope; do not invent a default monetary or quantity limit.
- **FX:** retain the approved FX rule: Owner/Administrator may enter and approve; Manager may enter proposals only; all other staff are view-only. A pending required FX approval blocks goods receipt posting.

### Accountant — restricted financial access

The Accountant role is intentionally narrower than general finance access. Grant only the permissions needed for bookkeeping, payment reconciliation, expense recording, and routine financial close.

**Allowed, when assigned to the task:**
- View and record payment transactions, payment references, settlement status, and reconciliation notes.
- Create and maintain expense drafts, attach receipts, categorize expenses, and view posted expense records.
- View cash-session totals and reconciliation differences if cash sessions are enabled.
- View limited accounting summaries such as daily/period totals by payment method, expense category totals, and aggregate revenue/expense/COGS figures needed for bookkeeping.
- Export only approved accounting-specific reports that exclude customer identifiers and detailed commercial breakdowns.

**Denied by default:**
- Customer names, phone numbers, addresses, conversations, customer lists, and customer-level purchase histories.
- Detailed order-line/customer linkage, individual customer spending, and customer segmentation.
- Product/SKU-level sales rankings, sales velocity, demand trends, campaign/channel performance, and other commercially sensitive sales analytics.
- Product pricing strategy, discount configuration/approval, promotion setup, and price-history administration.
- Supplier contact directory, negotiated supplier terms, supplier-specific price history, purchase strategy, and detailed procurement analytics. Access to a particular invoice/document must be explicitly granted only when needed for a bookkeeping task.
- Detailed inventory quantities by SKU/location, stock movement history, decant-source allocation, and operational stock reports, except narrowly scoped references needed to reconcile an authorized accounting transaction.
- Detailed product-level unit costs, margins, contribution analysis, and profitability dashboards. Accountant may see aggregate COGS totals required for accounting, but not the underlying SKU-level commercial analysis unless the Owner explicitly changes policy.
- Staff permissions, role management, security settings, audit-log administration, and user account administration.
- Approval/posting of refunds, discretionary discounts, FX rates, stock adjustments, goods receipts, or decant/inventory movements.
- Bulk export or unrestricted download of customer, order, supplier, product-performance, or inventory data.

**Data-minimization controls:**
- Provide purpose-specific screens and server-side field filtering; do not fetch restricted fields and merely hide them in the UI.
- Use aggregated accounting views where possible. Mask or omit customer and supplier identifiers in accounting views by default.
- Restrict export permissions separately from view permissions. Log every permitted export with actor, report type, filters, timestamp, and row count.
- Do not grant broad database, SQL-console, storage-bucket, or audit-log access to the Accountant role.
- Any temporary exception must be Owner-authorized, reasoned, time-limited, audited, and revoked when the task ends. Direct DENY restrictions remain effective unless changed by the Owner through the governed policy process.

### Launch configuration

At launch, the Owner may perform all business tasks using the Owner account. Do not create dummy staff accounts or weaken the role policy for convenience. When staff are hired, create individual accounts and assign the minimum role(s) needed. Test each role and its denied data paths before enabling access.

## 5. Catalogue and product model

Separate a fragrance identity from the sellable inventory variant and from the packaging/condition of a particular unit.

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `brands` | id, name, normalized_name, country (optional), archived_at | Fragrance brands |
| `fragrances` | id, brand_id, name, concentration, scent_family, gender_target, description, archived_at | Fragrance identity and descriptive data |
| `product_variants` | id, fragrance_id (nullable for non-fragrance supplies), SKU, variant_type, volume_ml, packaging_type, condition, is_active, created_at | Distinct sellable or stock-managed SKU |
| `product_prices` | id, variant_id, price, currency, valid_from, valid_to, created_by | Price history rather than overwriting past prices |
| `product_media` | id, variant_id, storage_path, media_type, sort_order | Product images and approved files |

### Product variant dimensions

Keep these concepts separate:

- Variant type: `DECANT`, `RETAIL_BOTTLE`, `TESTER_BOTTLE`, `DISCOVERY_SET`, `PACKAGING_SUPPLY`, `OTHER_SUPPLY`.
- Packaging type: `RETAIL_BOX`, `TESTER_BOX`, `NO_BOX`, `DECANT_ATOMIZER`, `OTHER`.
- Condition: `SEALED`, `OPENED`, `USED`, `DAMAGED`.
- Availability is not a product attribute; derive it from stock, reservations, and quarantine status.

A 5 ml decant and a 10 ml decant are different product variants/SKUs. Retail and tester bottles must be distinct variants so the business never misrepresents a tester as a retail-boxed product.

For decant SKUs, `volume_ml` represents the nominal sale volume. Actual fill tolerances and production yield rules belong to decant production logic and must be specified separately.

## 6. Suppliers and procurement

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `suppliers` | id, name, contact details, address, notes, is_active | Supplier directory |
| `purchase_orders` | id, supplier_id, order_number, status, transaction_currency, ordered_at, expected_at, created_by, notes | Planned purchases |
| `purchase_order_lines` | id, purchase_order_id, variant_id, ordered_qty, unit_cost, line_discount, tax_amount, notes | Items and agreed cost |
| `goods_receipts` | id, purchase_order_id, receipt_number, status, received_at, received_by, notes | Physical receipt event |
| `goods_receipt_lines` | id, goods_receipt_id, purchase_order_line_id, variant_id, received_qty, accepted_qty, rejected_qty, unit_cost_original, fx_rate_to_mmk_snapshot, fx_rate_snapshot_id (optional), unit_cost_mmk, condition, notes | Actual received quantity and inspection outcome |
| `supplier_documents` | id, supplier_id, purchase_order_id (optional), storage_path, document_type, uploaded_by | Invoices and provenance/supporting documents |

### Rules

- A purchase order does not increase stock.
- Accepted goods receipt lines create stock lots and inventory receipt movements.
- Rejected/damaged quantities must be recorded separately and must not become available stock.
- Preserve supplier invoice currency and original costs, discounts, tax, freight, customs, and fees. Capture an approved FX snapshot to MMK at the inventory-recognition point; never revalue historical lots using today's rate.
- Inventory valuation and management reporting use MMK.
- A posted goods receipt is corrected with a reversal/adjustment, not overwritten.
- Support partial receipts and multiple receipts against one purchase order.

## 7. Inventory, stock lots, and movement ledger

Inventory must distinguish finished sellable variants, full bottles held for direct sale, source bottles allocated to decanting, decant units, and packaging supplies.

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `inventory_locations` | id, name, is_active | One default location for v1; allows future extension without implementing multi-branch now |
| `stock_lots` | id, variant_id, location_id, source_type, source_line_id, lot_code, received_at, original_qty, unit_cost_mmk, base_currency (MMK), source_currency, source_unit_cost, fx_rate_to_mmk_snapshot, cost_status | Immutable receipt/production cost layer |
| `inventory_movements` | id, movement_number, movement_type, status, occurred_at, reference_type, reference_id, created_by, posted_at, notes | Header for each stock event |
| `inventory_movement_lines` | id, movement_id, variant_id, lot_id, quantity_delta, unit_cost_snapshot, location_id, reason_code | Signed stock change by variant and lot |
| `stock_reservations` | id, order_id, order_line_id, variant_id, lot_id (optional until allocated), location_id, reserved_qty, status, expires_at, created_at | Quantity committed to an order |
| `stock_allocations` | id, movement_line_id, stock_lot_id, allocated_qty, unit_cost_snapshot | Trace consumption/sale to one or more cost lots |
| `stock_counts` | id, count_number, location_id, status, counted_at, counted_by, posted_at | Physical stock count session |
| `stock_count_lines` | id, stock_count_id, variant_id, lot_id, expected_qty_snapshot, counted_qty, variance_qty, reason | Count results and discrepancy review |
| `inventory_units` | id, variant_id, lot_id, unit_code, unit_state, received_ml, remaining_ml, allocated_for_decant_at, sold_at | Individually traceable bottle units where unit-level liquid tracking is required |

### Ledger rules

- Posted movement lines are immutable. Fix an error using a linked reversal/correction movement.
- Stock on hand is derived from posted movement lines, optionally supported by a transactionally maintained balance projection for performance. A projection is rebuildable and never replaces the ledger.
- Reservations reduce available-to-promise stock but do not reduce physical on-hand stock until fulfillment/consumption is posted.
- Prevent overselling with atomic reservation/stock checks and row-level locking or equivalent concurrency-safe operations.
- FIFO is the proposed default cost allocation method for eligible stock lots. All stock-lot unit costs are valued in MMK; retain source-currency evidence.
- Store the cost snapshot on each allocation so later supplier price changes cannot rewrite historical COGS.
- Quarantined, rejected, damaged, and reserved stock must not be treated as generally available.
- Every movement must have a reason and source reference where applicable.

### Bottle-specific tracking

For each physical full bottle, the system must know whether it is:
- Available for direct full-bottle sale;
- Reserved for a full-bottle order;
- Allocated as a decant source;
- Quarantined;
- Sold;
- Empty/consumed; or
- Damaged/write-off.

A bottle allocated as a decant source cannot also be sold as a full bottle. Its remaining liquid is tracked in millilitres. Decant production consumes actual measured millilitres, including recorded wastage where applicable.

## 8. Decant production and costing

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `decant_batches` | id, batch_number, source_inventory_unit_id, status, started_at, completed_at, produced_by, reviewed_by, notes | Production batch tied to one source bottle |
| `decant_batch_inputs` | id, batch_id, input_type, source_lot_id (optional), variant_id, quantity, unit_of_measure, unit_cost_snapshot | Liquid and packaging inputs consumed |
| `decant_batch_outputs` | id, batch_id, output_variant_id, produced_qty, accepted_qty, rejected_qty, lot_id | Finished decant stock produced |
| `decant_batch_wastage` | id, batch_id, wastage_type, quantity_ml, reason | Measured liquid loss/wastage |
| `decant_cost_components` | id, batch_id, component_type, amount_original, transaction_currency, fx_rate_to_mmk_snapshot, fx_rate_snapshot_id (optional), amount_mmk, source_reference | Liquid, atomizer, label, packaging, labor/other approved cost components |

### Rules

- A batch references its source bottle and records actual liquid consumed in ml.
- Record output quantity by decant SKU and accepted/rejected units.
- Packaging materials are inventory inputs and must be consumed through inventory movements.
- Wastage is explicit and cannot be hidden inside unexplained yield differences.
- A completed batch posts source-liquid and packaging consumption and creates finished-decant stock atomically.
- A completed batch cannot be edited in place; correct it with a reversal/rework process that preserves history.
- Calculate batch cost from traceable input costs and approved additional cost components, converting foreign-currency inputs using their recorded MMK FX snapshots. Allocate cost to accepted outputs using the documented costing policy.
- Do not count the source bottle as available full-bottle stock after allocation to decant production.
- Exact yield, fill tolerance, rounding, labor allocation, and overhead policy are open decisions for `DECANT_COSTING.md`.

## 9. Customers, sales, and orders

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `customers` | id, display_name, phone, email, notes, created_at, archived_at | Customer profile; guest/anonymous sales must also be supported |
| `customer_addresses` | id, customer_id, recipient, phone, address fields, township, city, delivery notes | Delivery addresses |
| `sales_orders` | id, order_number, channel, order_status, payment_status, fulfillment_status, customer_id (nullable), transaction_currency (MMK for v1 sales), subtotal, discount_total, delivery_fee, tax_total, grand_total, created_by, confirmed_at, completed_at | POS or online/social order |
| `sales_order_lines` | id, order_id, variant_id, description_snapshot, sku_snapshot, qty, unit_price, discount_amount, line_total, fulfillment_status | Item and price snapshot |
| `order_status_history` | id, order_id, old_status, new_status, changed_by, changed_at, note | Order state history |
| `order_line_allocations` | id, order_line_id, stock_lot_id, reserved_qty, fulfilled_qty, unit_cost_snapshot | Links order quantity to stock/cost lots |
| `sales` | id, order_id, sale_number, posted_at, posted_by, subtotal, discount_total, grand_total, currency | Posted sale record, if separated from order lifecycle |
| `sales_returns` | id, order_id, return_number, status, reason, requested_by, approved_by, posted_at | Return workflow |

### Rules

- Separate order status, payment status, and fulfillment status; they are independent state machines.
- Social channels include manually managed sources such as Facebook, Messenger, TikTok, Telegram, walk-in, and other configurable sources.
- Store item description, SKU, unit price, discount, and tax snapshots on order lines. Historical receipts must not change when catalogue data changes.
- Draft orders do not reduce available stock until a reservation is created.
- Order confirmation/reservation, sale posting, and fulfillment must have explicit transition rules.
- Cancelled orders release reservations; completed orders consume reserved stock through posted inventory movements.
- Guest checkout/POS sales are allowed; customer linkage is optional.
- Returns do not automatically imply a refund or restock. Returned item condition and inspection determine whether stock can be returned to sellable inventory.
- Prevent arbitrary edits to posted sales. Use returns, credit/refund records, and reversal entries.

## 10. Payments, refunds, and fulfillment

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `payments` | id, order_id, payment_method, payment_reference, amount_original, transaction_currency, fx_rate_to_mmk_snapshot, fx_rate_snapshot_id (optional), amount_mmk, status, received_at, recorded_by | One or more payments per order; supports deposits and split payments |
| `payment_allocations` | id, payment_id, order_id, allocated_amount | Allocates received money to an order balance |
| `refunds` | id, order_id, payment_id (optional), amount, currency, reason, status, requested_by, approved_by, posted_at | Refund request and posting |
| `fulfillments` | id, order_id, fulfillment_number, method, status, recipient_snapshot, address_snapshot, tracking_reference, prepared_by, dispatched_at, delivered_at | Delivery/pickup lifecycle |
| `fulfillment_status_history` | id, fulfillment_id, old_status, new_status, changed_by, changed_at, note | Delivery state history |

### Rules

- Payment status is derived from payment records and allocations, not manually set without supporting transactions.
- Support partial payments, deposits, COD collection, multiple payment methods, and payment failures/reversals.
- Record payment method and reference; never store card credentials or sensitive payment secrets.
- Refunds require explicit permission and approval rules. A refund must reference the original payment/order where possible.
- A refund does not automatically restock returned products; return inspection and inventory posting are separate.
- Delivery status must not be used as a substitute for payment status.
- Payment, refund, and fulfillment histories are append-only after posting.

## 11. Expenses and finance

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `expense_categories` | id, name, stable_key, is_active | Configurable expense categories |
| `expenses` | id, expense_number, category_id, description, amount_original, transaction_currency, fx_rate_to_mmk_snapshot, amount_mmk, incurred_at, status, supplier_id (optional), created_by, approved_by, posted_at | Operating expense record |
| `expense_documents` | id, expense_id, storage_path, document_type, uploaded_by | Receipts and supporting files |
| `cash_sessions` | id, opened_by, opened_at, opening_amount, closed_by, closed_at, expected_amount, counted_amount, variance_amount, status | Optional cash drawer reconciliation for POS |
| `cash_session_entries` | id, cash_session_id, entry_type, reference_type, reference_id, amount, currency, created_at | Cash movement evidence |

### Rules

- Revenue is not profit. Management reporting is in MMK and must account for COGS, expenses, refunds, payment fees, delivery/courier charges, marketing, and delivery subsidies.
- Record realized FX gain/loss from later supplier settlement separately; do not silently change historic inventory cost.
- Do not infer profit from sales totals alone.
- Posted expenses are corrected by reversal/adjustment rather than deletion.
- Expense approval and posting are separate states where required.
- Preserve original currency and exchange-rate details if multi-currency purchasing is enabled.

## 12. Currency and foreign-exchange model

### Approved v1 policy

- Base and reporting currency: **MMK**. Customer-facing sales/POS are MMK for v1.
- Supported supplier purchase currencies: **USD, THB, SGD, CNY, EUR** (ISO 4217 codes).
- Purchase-costing FX method: **manual entry is authoritative**. A permitted staff member enters the applied rate; approval requirements are controlled by permissions and business rules.
- Purchase-costing FX effective date: **goods receipt date**.
- Define the rate direction as **MMK per 1 unit of foreign currency**.
- Preserve original invoice amount/currency, applied rate, effective date, source/evidence, capture timestamp, entering actor, approver where required, and resulting MMK amount.
- Once a goods receipt is posted, its applied FX snapshot and resulting stock-lot MMK cost are immutable. Correct mistakes through a reversal/correction workflow; never silently refresh historical rates.
- MMK-origin transactions use rate 1 and original amount equals MMK amount.
- Later supplier settlement FX gain/loss is recorded separately from historical inventory cost.

### Binance P2P reference-rate assistance

- Scentora may retrieve Binance P2P public market quotes for **USDT/MMK** as an indicative reference, subject to quote availability in the target market and implementation-time verification of endpoint behavior and terms.
- Binance P2P reference quotes are **not the accounting FX rate** and must never be silently applied to a purchase or posted receipt.
- Display quote side (buy/sell USDT), rate, observation/fetch timestamp, and available payment-method, merchant-ad, and order-limit context. P2P ads vary by merchant, payment method, amount, and availability; a quote is not a guaranteed executable exchange rate or official bank rate.
- A permitted user must review the reference and manually enter/confirm the applied MMK-per-invoice-currency rate. Preserve the reference separately as supporting evidence.
- If the feed is unavailable or unsuitable, manual entry must continue to work. Permit a note or attachment as evidence.
- Do not request/store Binance API keys for public quote retrieval. Do not implement P2P order placement or crypto trading in Scentora.

### Suggested data model

Add an `fx_rate_observations` table for non-authoritative references, with: `id`, `provider` (e.g. `BINANCE_P2P`), `base_currency`, `quote_currency`, `trade_side`, `rate_value` (NUMERIC), `observed_at`, `fetched_at`, `filter_context` (JSON), and `source_reference`. The Binance observation is expected to represent USDT quoted in MMK, not a direct USD fiat conversion.

For the applied purchase rate, store an immutable FX snapshot on the goods-receipt line or in a normalized immutable snapshot table. Include `from_currency`, `to_currency` (MMK), `rate_value`, `effective_date` (receipt date), `source_type` (`MANUAL`), optional `reference_observation_id`, `entered_by`, `approved_by`, and `captured_at`. The applied snapshot must remain reproducible without a live provider.

Use NUMERIC for rates and monetary amounts, retaining precision until the documented rounding boundary.


## 13. Audit and settings

### Tables

| Table | Important fields | Purpose |
|---|---|---|
| `audit_logs` | id, actor_user_id, action_key, entity_type, entity_id, occurred_at, before_data, after_data, request_id, metadata | Append-only business/security audit trail |
| `app_settings` | key, value_json, description, updated_by, updated_at | Approved configurable business settings |
| `number_sequences` | sequence_key, current_value, updated_at | Safe generation of order, receipt, purchase, and batch numbers |

### Rules

- Audit staff/role changes, catalogue and price edits, purchasing, receipts, stock movements, decant batches, discounts, order transitions, payment/refund actions, expenses, and settings changes.
- Audit events should identify the actor, action, target, timestamp, and relevant before/after details.
- Ordinary application users must not update or delete audit history.
- Avoid storing secrets or unnecessary personal data in audit payloads.
- Human-readable document numbers must be generated safely under concurrency; do not rely on client-side counters.

## 14. Important relationships

- One brand has many fragrances.
- One fragrance has many product variants.
- One variant has many prices, stock lots, movement lines, and order lines.
- One supplier has many purchase orders.
- One purchase order has many lines and may have multiple goods receipts.
- One goods receipt has many receipt lines; accepted lines create stock lots and receipt movements.
- One stock lot has many movement/allocation records.
- One source inventory unit may be consumed by multiple decant batches over time until depleted.
- One decant batch has multiple inputs, outputs, wastage records, and cost components.
- One customer has many orders and addresses.
- One order has many lines, reservations/allocations, payments, refunds, and fulfillments.
- One user has many role assignments and permission overrides; one role has many permission grants.
- One user may perform many audit events.

## 15. Indexing and integrity requirements

At minimum, plan indexes for:
- Unique SKU, brand normalized name where appropriate, fragrance lookup fields.
- Foreign keys used in joins and filters.
- Order number, order creation date, channel, order status, payment status, fulfillment status.
- Stock lot by variant/location/received date; movement by variant/lot/date/reference.
- Reservation by variant/location/status/expiry.
- Supplier purchase orders and goods receipt references.
- Audit actor/date/entity.
- User-role assignments, role-permission lookups, and active user-permission overrides.

Use check constraints to enforce positive quantities where appropriate, nonnegative monetary values where appropriate, valid date ranges, and valid state combinations. Signed inventory deltas are allowed in the ledger; the movement type and posting logic determine their meaning.

Use unique idempotency keys for retryable critical operations (such as order posting, payment recording, and batch completion) to prevent duplicate writes on network retries.

## 16. Transaction boundaries

The following must be atomic:
1. Goods receipt posting: validate receipt → create lots → post receipt movements → update any balance projection.
2. Reservation: validate available quantity → allocate lot quantities → create reservations.
3. Sale completion: validate order and payment policy → consume reserved stock → post sale/COGS references → transition order.
4. Decant completion: validate source-bottle remaining liquid and packaging stock → post all inputs/wastage → create output lot and stock → complete batch.
5. Inventory adjustment: validate permission/reason → record count/approval → post adjustment movement.
6. Refund posting: validate original payment, remaining refundable balance, permissions/approval → record refund and related accounting/inventory effects.
7. Expense posting: validate approval and supporting details → post immutable expense record.

All critical operations must be concurrency-safe and idempotent.

## 17. Security and RLS design requirements

- Enable RLS on tables exposed through Supabase APIs.
- Define explicit policies for each table and operation; do not assume that hiding tables from the UI is sufficient.
- Keep authorization data protected from self-escalation.
- Resolve the authenticated Supabase user on trusted server paths.
- The Drizzle direct-Postgres access strategy must be reviewed carefully: a privileged direct connection does not automatically carry the caller's Supabase JWT/RLS context. Use a deliberately designed server authorization boundary and least-privilege database roles or a supported JWT-aware approach.
- Never expose service-role or database credentials to browser code.
- Test both allowed and denied access for every role, including combined-role users and deactivated users.

## 18. MVP implementation priority

### Required for first usable internal release
- Profiles, roles, permissions, user-role and role-permission tables.
- Brands, fragrances, product variants, and price history.
- Suppliers, purchase orders, goods receipts, and receipt lines.
- Stock lots, movement ledger, reservations, and stock allocations.
- Individually tracked source bottle state and remaining ml.
- Decant batches, inputs, outputs, wastage, and costing components.
- Customers, sales orders, order lines, and order status history.
- Payments and basic refunds with permission controls.
- Audit logs and app settings.

### Can follow after core stock and sales reliability
- Advanced fulfillment tracking and courier integrations.
- Cash sessions and advanced reconciliation.
- Loyalty program and points ledger.
- Multi-currency analytics and advanced financial reporting.
- Multi-branch stock transfers and consolidation (future scope only).

## 19. Open decisions required before production migrations

The logical model deliberately leaves these decisions open; resolve them in business rules/costing specs before final SQL migrations:

1. FX permissions and v1 policy are resolved: Owner/Administrator enter and approve; Manager proposes only; others view approved rates/reference observations. Manual applied rate uses goods-receipt date. Binance P2P is optional reference evidence only, never an auto-applied accounting rate; verify endpoint availability/terms before implementation.
2. Define landed-cost allocation (freight, tax, discounts, customs, fees) and FX conversion policy.
3. Confirm FIFO policy and exact cost-layer behavior for returns and reversals.
4. Define how a physical bottle is uniquely tracked and how remaining ml is measured/adjusted.
5. Define decant fill tolerance, yield rounding, and treatment of wastage.
6. Define whether one production batch can use multiple source bottles (initial design assumes one primary source bottle; multi-source can be modeled with multiple inputs if required).
7. Define reservation expiry and cancellation policy.
8. Define payment method list, COD settlement, deposits, and refund limits.
9. Stock-adjustment threshold amount/basis and whether Manager approval must be independent of the request, count, or preparation remain OPEN. Discount and refund approval authority is Owner/Administrator only, while whether an Owner or Administrator may approve their own request remains OPEN (O-024).
10. Confirm customer data retention and privacy requirements.
11. Finalize exact RLS policies and Drizzle connection model before exposing any database tables to the application.
12. Confirm whether cash drawer sessions are needed in the first POS release.

Do not implement production migrations until these decisions are reviewed and the corresponding SQL/Drizzle schema and tests are approved.

## 20. Loyalty (later release)

Loyalty is not required for the initial MVP. When implemented, use a configurable loyalty program and an immutable points ledger rather than storing only a mutable balance.

Potential tables:
- `loyalty_programs`
- `loyalty_accounts`
- `loyalty_transactions`

Earn/redeem rules, refunds, expiry, and exclusions must be specified in business rules before activation.


---

## Merchandising, packaging, bundle and promotion data model

- Add an editable fragrance merchandising segment reference with initial values UAE, DESIGNER, NICHE and ULTRA_NICHE. Keep it separate from origin, concentration, scent family and gender target; audit changes.
- Enforce decant variant volumes of 2, 5, 10 and 30 ml for launch. Other bottle capacities are not restricted.
- Model packaging supplies independently. A sellable decant variant identifies fragrance, nominal volume and packaging configuration; different packaging for the same fragrance/volume means distinct SKUs.
- Link each decant variant to packaging recipe/BOM component lines. Record actual packaging SKU and quantity consumed per production batch. Preserve liquid and packaging cost components separately.
- Add conceptual bundles and bundle_components entities. Components reference active sellable SKUs and quantities. Reserve all components atomically; consume from each component's stock lots and retain component-level COGS; cancellation releases all component reservations. Snapshot composition and price on order/sale.
- Do not treat a virtual bundle as one stock item. Pre-packed bundle inventory remains disabled pending O-021.
- Add conceptual promotions, eligibility, redemption and applied-promotion snapshot entities. Record status, schedule, eligible products/segments, mechanics, limits, actor/approver and audit timestamps.
- Until O-018 through O-020 are approved, promotions are draft/preview only; activation/redemption disabled server-side. Campaigns cannot bypass Owner/Admin approval for discretionary discounts. Preserve original price, discount, final price and campaign reference.
- Preserve sale-time segment, size, packaging, bundle composition and campaign snapshots for authorized reporting; Accountant remains restricted.


---

## Founder-approved SaaS and operations addendum — 30 November 2026

This addendum supersedes any earlier single-business/single-location assumption above. The first tenant is Scentora by Zeus, but all tenant-owned entities must be organization-scoped from the first schema. One main location is used initially; the model supports multiple locations later.

### Additional logical entities
- organizations, organization_members, organization_settings and tenant-scoped locations.
- supplier_payments and supplier_payment_allocations for deposits, partial payments and multiple payments.
- cash_registers, cash_sessions, cash_session_movements and immutable close/reconciliation events.
- order_revisions, shipment/partial-fulfillment records, delivery_attempts, complaint/return inspection and replacement links.
- payment_evidence/verification events, payment allocations, COD collection and separate courier remittance.
- audit/idempotency/file metadata and notification outbox records must carry tenant context.

### Tenant integrity
Tenant-owned rows carry organization_id. Tenant-local unique keys include organization_id. Use composite foreign keys where practical to prevent cross-tenant references. Apply tenant context to joins, nested records, storage, exports, reports, jobs and caches. RLS and grants are reviewed together. Do not assume a direct Drizzle connection inherits Supabase Auth JWT identity; O-013 remains a proof gate. No unrestricted service_role/postgres runtime path.

### Additional approved invariants
- POS cash sessions are mandatory; cash activity requires an open session and close records expected/count/variance.
- Negative stock is blocked in normal operations.
- Product and supplier master records are archived, not deleted.
- Supplier deposits/partial/multiple payments are separate transactions allocated to supplier obligations; payment does not create inventory cost a second time.
- Stock adjustment requester, counter, preparer and approver are independent. Manager approval only within Owner-configured threshold; until threshold/basis configured, Owner/Admin approval.
- Multiple shipments per order; shipment quantity cannot exceed unshipped order quantity; dispatch and stock deduction are atomic.
- Order confirmed price snapshots are immutable; edits require reason/history and atomic reservation changes.
- Refund cap uses original paid allocation, discounts and previous refunds; not current catalogue price.
- COD customer collection and courier remittance are distinct records.
- Return starts in quarantine pending inspection; opened/used decants are never resold.
- All tenant-bound files, reports, jobs and exports must enforce tenant access, not merely tenant-prefixed paths.

This is a logical extension only. It is not executable SQL; O-013 and module-level migration review remain mandatory.
