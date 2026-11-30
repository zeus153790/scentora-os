# Scentora OS — RBAC Specification

## Principles
Individual accounts; tenant-scoped roles; multiple active role grants combine by union; explicit DENY overrides grants/ALLOW; default deny; inactive/revoked/expired user or membership denied; server authorization on every protected operation; least privilege; no self-escalation; sensitive approvals independent. UI hiding is presentation only.

## Roles
Owner (business ownership/Owner-only authority); Administrator (trusted administration, cannot become Owner); Manager (operations and limited independent stock approval); Sales Staff (POS/orders/customer tasks); Inventory Staff (receiving/count/production); Accountant (narrow bookkeeping/reconciliation); optional future Fulfillment Staff. Owner may be sole user initially.

## Permission resolution
Use stable keys such as `catalog.products.view`, `orders.edit`, `inventory.adjust.request`, `inventory.adjust.approve`, `cash_sessions.open`, `payments.verify`, `refunds.approve`, `fx_rates.enter`, `fx_rates.approve`, `reports.export`. Resolve active identity and membership, union active role grants, apply overrides, explicit DENY wins, no grant denies. Override requires authorized actor, reason, expiry/revocation and audit. Protect Owner-only permissions from ordinary grants/overrides.

## Approval authority
- Every discretionary discount: Owner/Admin approval.
- Every refund: Owner/Admin approval.
- FX: Owner/Admin enter and approve; Manager proposal only; other roles view-only; pending approval blocks receipt.
- Stock adjustment: independent requester/counter/preparer/approver. Manager only within Owner-configured threshold; otherwise Owner/Admin. Until threshold/basis configured Owner/Admin only.
- Dispatch: Manager/Admin/Owner.
- COD remittance review: Manager/Admin/Owner.
- Complaint/return: Manager primary; Admin/Owner may authorize. Refund separately Owner/Admin.
- Payment verification: Sales Staff, Manager, Admin, Owner. Verification is not settlement/refund approval; suspicious/disputed independent review where practical.
- Sensitive requesters cannot approve their own actions; no self-approval fallback.

## Accountant boundary
Allowed when explicitly granted: payment refs/status/reconciliation; expense drafts/receipts/categories/posted expenses; cash session totals/variances; aggregate period totals by payment method/expense category; aggregate revenue/expense/COGS and narrow accounting exports without customer IDs or detailed commercial breakdowns.

Denied by default: customer PII/conversations/history/spending; order/customer linkage; SKU performance/rankings/velocity/channel/campaign; pricing/discount/promotion administration; supplier directory/negotiated terms/prices (specific invoice exception separately granted); detailed SKU/location stock/movement; SKU-level cost/margin; role/security/audit administration; approval of refunds/discount/FX/stock/receipt/production; bulk customer/order/supplier/product/inventory exports. Enforce at data source/server; use purpose-built aggregate views. View/export separate and exports audited.

## Owner protection
Admin cannot transfer ownership, remove last Owner, assign Owner or grant themselves Owner-only authority. All role changes audited. Owner action remains attributable.

## Required tests
Multi-role union; DENY precedence; missing grant; expiry/revocation; inactive user; cross-tenant resource; self-approval; requester/counter/preparer independence; Accountant denied data/export; last Owner protection; fail-closed permission resolver.
