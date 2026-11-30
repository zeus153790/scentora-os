# Scentora OS — Business Workflows

**Status:** Consolidated Founder-approved operational baseline. Remaining accounting/policy questions are in DECISIONS_LOG.md.

## Master lifecycle
Catalogue/supplier → purchase order → receipt and FX approval → stock lots → bottle allocation/production → available stock → POS or customer order → payment → shipment/delivery → complaint/return/replacement/refund → reconciliation/reporting. A PO does not create stock. Orders, Sales, Payments, Shipments and Inventory movements are separate linked records.

## Catalogue
Launch sizes 2/5/10/30ML only. UAE, Designer, Niche, Ultra-niche are editable Scentora segments. Retail/tester/decant are distinct variants. Packaging choices are separate SKUs. Archive products/suppliers after use; historical documents remain readable. Price changes never rewrite confirmed prices.

## Purchasing and supplier payments
PO records supplier, currency, lines and expected quantities; it creates no stock. Receive/count/inspect; record ordered, received, accepted, rejected quantities and evidence. Manual FX in MMK per foreign-currency unit, effective receipt date. Owner/Admin approve; Manager may propose only. Pending required FX approval blocks posting. Posting accepted quantities creates lots/movements atomically and idempotently. Rejected goods do not enter available stock. Support supplier deposits, partial and multiple payments; each payment has independent amount/currency/method/date/reference/evidence and allocations against supplier obligations. Show unapplied and outstanding balances without duplicating acquisition cost. Direct receipt O-017 and landed cost/tax O-001/O-002 remain open.

## Inventory and stock adjustments
One main location initially; model multiple locations. Available stock derives from movements and active reservations; reservations do not reduce physical on-hand. Block negative stock. Ledger records receipt, production, sale, transfer, reservation/release, return disposition, count adjustment, damage/write-off and reversal. Posted movements immutable. Source bottles have unique identity, lot cost, initial/remaining ml, allocations and wastage. A bottle allocated to decant production cannot remain available for full-bottle sale. Quarantine/damaged stock unavailable.

Stock adjustment requests include item/location, system/count quantity, variance, evidence and reason. Requester, counter, preparer and approver must be independent. Manager can approve only within Owner-configured threshold. Until threshold/basis exists, Owner/Admin approval required; above threshold Owner/Admin.

## Decant production
Record source bottle, operator, actual ml, output SKU/size, packaging use, accepted/rejected quantities and wastage. Completion atomically consumes actual liquid and packaging and creates sellable stock only for accepted output. Rejected/damaged units are not sellable. Idempotent completion prevents double consumption. Labor/overhead/wastage/rounding policies remain open where specified in costing docs.

## POS and cash sessions
Cash session required before cash POS. Record register/location, opener, opening float/time, every drawer movement, cash sale/refund/payout/pay-in, expected closing cash, counted cash, variance, reason and closer. Close is an immutable event; corrections are linked adjustments. POS sale, stock consumption, payment/cash movement must be consistent and idempotent. Variance approval/denomination details remain O-026.

## Orders and reservations
Record channel, customer, immutable line snapshots, discount approval, reservation and lifecycle. Confirmed prices do not change with catalogue. Authorized edits require reason/history; existing lines retain price; new lines use current price. Stock check before quantity increase; reservation/order update atomic. Insufficient stock rejects edit and preserves original state. Total changes require customer confirmation. Shipped items cannot be ordinarily edited.

Reservation default 24h from confirmation; Owner-configurable. Notify customer and responsible staff before expiry. Staff request extension; Manager/Admin/Owner approves. Expiry releases eligible unshipped stock and marks Expired/Payment Required. Shipped/in-progress shipment quantities protected. Reminder timing, extension limits and repeated expiry remain open.

## Partial fulfillment and delivery
Multiple shipments per order. Manager/Admin/Owner authorize dispatch. Store courier, tracking, parcel reference, dispatch time, fee, status, recipient, items/quantities, notes and evidence. Prevent duplicate shipment quantities. Dispatch and stock consumption atomic. Shipped history cannot be silently edited. Unshipped quantities remain reserved until fulfillment/cancel/expiry. Manual courier workflow initially; future adapter boundary. Delivery failure creates case, not auto-cancel; track retry attempts and customer contact.

## Payments, COD and refunds
Payment records separate from orders and shipments. Screenshot/receipt accepted as initial verification evidence by Owner decision; record submitted/verified/rejected/disputed/settled distinction, method, amount, reference, date/time, verifier, evidence, notes and settlement reference. Detect duplicates/mismatches; suspicious/large/disputed cases get independent review where practical. A screenshot is not independent bank settlement proof. Sales Staff, Manager, Administrator and Owner may verify under approved policy.

Wrong amount stays pending while remainder/adjustment investigated. COD customer is paid when courier confirms collection. Courier remittance to Scentora is a separate record, recorded by staff and reviewed by Manager/Admin/Owner. Refund Owner/Admin approval always; calculate from original paid-price allocation, discounts and previous refunds. Prefer original method; record exception reason. Formal accounting recognition remains separate/open.

## Complaints, returns and replacements
Cases link original order/shipment, item/quantity, issue, explanation, photos/videos, responsible party and resolution. Focus fulfillment error (wrong item/size/quantity, missing item, packing leak) and delivery damage, not unrestricted change-of-mind returns. Customer chooses refund or replacement of originally ordered product. If unavailable, offer refund or mutually agreed alternative. Manager is primary return/complaint authority; Admin/Owner may authorize. Refund still Owner/Admin. Request photos/videos first; physical return only if necessary and safe. Scentora pays replacement delivery for its fulfillment error/delivery damage; other return costs Manager decides case-by-case. Return enters quarantine pending inspection; restock only if safe/sellable, quarantine, or damaged/non-sellable. Opened/used decants never resold. Courier claim does not delay customer remedy.

## Completion and communication
Order complete when all items delivered or otherwise resolved and required customer payment confirmed. Partial cancellation applies only to unshipped items; release reservation, preserve shipped history, recalculate balance. Canceled orders retained with reason. Channels Facebook, Messenger, TikTok, Telegram, phone/manual; system templates, staff send manually; record channel, timestamp, staff, message reference and outcome. Notify on confirmation, payment, delivery, payment issue, delivery failure, cancellation and replacement updates.

## Bundles, promotions and reports
Bundles use explicit component SKUs/sizes/quantities; reserve/deduct atomically and preserve component COGS. Pre-packed bundle stock disabled pending O-021. Campaign draft/preview only pending O-018–020. Dashboard includes sales totals, pending/unpaid/cancelled, fulfillment, delivery failures, refunds, COD outstanding and payment reconciliation. Reports cover daily/monthly, channel, product, payment, fulfillment, delivery issues, returns/refunds, subject to permissions. Do not equate order total, payment, courier remittance, revenue or profit. Exports permission-controlled and audited.
