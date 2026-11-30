# Scentora OS — Database Design Specification

**Status:** Logical model only; not executable SQL or migration. O-013 connection/RLS proof is prerequisite.  
**Database:** Supabase PostgreSQL; schema/migrations via Drizzle Kit.

## Principles
PostgreSQL source of truth; UUID IDs; NUMERIC for money/FX/ml/rates; explicit ISO currency; UTC timestamptz; FK/check/unique/index constraints; organization_id on all tenant-owned records; cross-tenant references forbidden; immutable posted stock/financial events; archive master data; critical operations atomic/concurrency-safe/idempotent; audit actor and tenant.

## Tenant and identity entities
organizations(id,name,slug,status,timezone,base_currency); organization_members(organization_id,user_id,status,invited_by,joined_at,revoked_at); profiles(user_id FK auth.users, display_name, approved contact fields, active); roles(tenant-scoped, protected system role keys); permissions(permission_key); role_permissions; user_roles; user_permission_overrides(ALLOW/DENY, reason, actor, expiry/revocation); organization_settings; locations. Initial bootstrap one Scentora tenant/Owner; future users may belong to multiple organizations.

## Tenant integrity
Tenant-owned tables have organization_id NOT NULL after bootstrap. Tenant-local unique keys include organization_id. Composite FKs validate same-tenant relationships. Index organization_id as leading filter for tenant queries/RLS. Verify nested objects, storage, jobs, caches, reports and exports. RLS and grants reviewed together. Direct Drizzle connections do not inherit Auth JWT automatically; no RLS assumption before O-013. No routine superuser/service_role bypass path.

## Domain entities
**Catalog/packaging:** brands, fragrances, attributes, merchandising_segments, product_variants, SKUs, sku_price_history, product_media, packaging_designs, packaging_supplies, compatibility, consumption recipes. Distinguish retail/tester/decant; enforce 2/5/10/30ML.
**Suppliers/purchasing:** suppliers/contacts/terms; purchase_orders/lines; goods_receipts/lines/evidence; supplier_obligations/invoices; supplier_payments/payment_allocations/credits/claims; fx_rate_proposals/approvals/applied snapshots.
**Inventory:** locations, stock_lots, inventory_movements, reservations/allocations, stock_counts/lines, adjustment_requests, transfers, quarantine/dispositions, physical_source_bottles and allocations.
**Production:** production_batches, inputs, outputs, wastage, cost_allocations/evidence.
**Customers/orders/sales:** customers/contacts/channel_refs/communication_events; orders/lines/revisions/status_events/cancellations; sales/sale_lines/cost_allocations/discount_approvals.
**Fulfillment:** shipments/lines, delivery_attempts/evidence, complaint_cases, return_authorizations/inspections/dispositions, replacement_links.
**POS:** cash_registers, cash_sessions, cash_session_movements, cash_session_close/reconciliation events.
**Payments/finance:** payment_transactions/evidence/verification_events/allocations/disputes; COD collections, courier_remittances/allocations; refund_requests/approvals/refunds/allocations; expenses/evidence/approvals; reconciliation records.
**Bundles/promotions:** bundle_definitions/components/price_history/snapshots; campaign_drafts/rules/previews; activation/usage only after policy approval.
**Shared:** audit_events, idempotency_records, file_metadata, notification_outbox, background_jobs. Future platform tables: plans/subscriptions/entitlements/usage/support_grants, separate from tenant roles/business records.

## Integrity constraints
Tenant-local uniqueness includes organization_id. Child FKs enforce same tenant. Monetary rows include currency/exact amount; FX snapshot records direction/effective date/source/actor/evidence. Nonnegative quantity constraints where appropriate. Idempotency unique by tenant/operation/key. One active session per register/drawer. Shipment quantity <= remaining order quantity. Refund allocation <= eligible original paid allocation less prior refunds. Payment allocation <= unapplied payment/obligation balance subject to explicit exception workflow. Reservations <= available stock. Posted ledgers protected from update/delete. Archive prevents inappropriate new selection.

## Atomic transaction boundaries
Receipt posting: accepted quantities → lots/movements → obligation/status → audit. Reservation/order revision: lock stock → adjust reservation → revision/status → audit. POS: validate open session → sale snapshots → stock lot allocations/movements → payment/cash events → audit. Production: lock source/packaging → consume actual inputs → accepted output lots → ml balance/cost → audit. Stock adjustment: independent approval/threshold → movement → request state → audit. Dispatch: verify role/remaining qty → shipment → stock consumption → audit. Payments/refunds/supplier allocations: lock balances, validate caps/approval, create immutable allocation and audit. Cash close: lock session, calculate expected, record count/variance, close event.

Use row locks, conditional updates or suitable isolation; do not use unprotected read-then-write. Idempotency result stored with transaction.

## Audit and migration
Audit includes organization, actor, action, entity, timestamp, outcome, reason, approval, correlation ID and safe before/after. Avoid secrets/unnecessary PII. Runtime cannot rewrite audit history. Drizzle schema/migrations version-controlled; review generated SQL; test clean bootstrap and upgrade. RLS/grants in reviewed migrations for exposed tables. pgTAP tests each operation allow/deny and assert actual effects. Index policy predicates. No production migration without explicit approval.

## OPEN
Landed cost/tax, bottle residual value, wastage/fill tolerance, labor/overhead, rounding, return accounting, reservation edge cases, payment provider/fee details, expense approval, numeric stock threshold, MFA recovery, O-013 connection/RLS, privacy retention, backup RPO/RTO, direct receipts, promotions, prepacked bundles, packaging sourcing, target margins and formal accounting recognition.
