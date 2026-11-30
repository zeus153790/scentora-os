# Scentora OS — Role-Based Access Control (RBAC) Specification

**Status:** Reconciled authorization baseline. `DECISIONS_LOG.md` and the latest explicit Owner approval remain authoritative. The final granular permission catalogue and default role grants are OPEN; this document does not authorize invented grants or approval limits.

## 1. Purpose and principles

RBAC controls what each authenticated staff member may view or do in Scentora OS.

Core rules:
1. Every staff member uses an individual account. Never share accounts.
2. A user may have one or multiple active roles.
3. **Combined-permission model (approved):** effective permissions are the union of permissions granted by all active roles assigned to the user.
4. Per-user `ALLOW` and `DENY` overrides support governed, audited exceptions. An active explicit `DENY` overrides a role-derived grant and an `ALLOW` override.
5. Authorization is enforced on the server for every protected action and at the database boundary where applicable. Frontend visibility is only a usability feature.
6. Apply least privilege: roles receive only the permissions needed for their duties.
7. A missing grant, inactive account, inactive/revoked/expired assignment, or failed authorization resolution is denied by default.
8. Deactivating a staff account prevents future access but does not erase historical transactions or audit records.
9. Historical financial and inventory records must remain attributable to the user who performed the action.

## 2. Initial roles

The following built-in roles are the approved v1 baseline. The final permission catalogue, default role grants, and governed custom-role administration remain OPEN; no implementation may infer them from role names.

| Role | Intended responsibility |
|---|---|
| Owner | Business owner; complete business authority and ownership-only actions |
| Administrator | User/account administration and system configuration within granted limits |
| Manager | Supervises day-to-day business operations and staff |
| Sales Staff | POS, customer records, and sales orders |
| Inventory Staff | Receiving, stock counts, stock movements, and decant production |
| Accountant | Restricted bookkeeping and reconciliation access only |
| Fulfillment Staff | Optional future role; do not seed or assign unless fulfillment becomes a separately approved job |

The Owner role is protected. Administrators and other staff must not grant themselves Owner privileges, transfer ownership, remove the last Owner, or perform Owner-only operations.

## 3. Permission model

Use granular permission keys grouped by domain. Initial examples:

- Dashboard: `dashboard.view`, `dashboard.view_financial`
- Users and roles: `staff.view`, `staff.invite`, `staff.update`, `staff.deactivate`, `roles.view`, `roles.manage`, `permissions.assign`
- Catalogue: `products.view`, `products.create`, `products.update`, `products.archive`, `prices.view`, `prices.update`
- Suppliers and purchasing: `suppliers.view`, `suppliers.manage`, `purchases.view`, `purchases.create`, `purchases.approve`, `receiving.create`
- Inventory: `inventory.view`, `inventory.receive`, `inventory.count`, `inventory.adjust`, `inventory.transfer`, `inventory.quarantine`
- Decants: `decants.view`, `decants.produce`, `decants.void_batch`
- Customers and sales: `customers.view`, `customers.manage`, `sales.view`, `sales.create`, `sales.discount`, `sales.cancel`
- Payments and refunds: `payments.view`, `payments.record`, `refunds.create`, `refunds.approve`
- FX: `fx_rates.view`, `fx_rates.enter`, `fx_rates.approve`
- Fulfillment: `fulfillment.view`, `fulfillment.prepare`, `fulfillment.dispatch`, `fulfillment.update_delivery`
- Finance: `expenses.view`, `expenses.create`, `expenses.approve`, `costs.view`, `reports.financial`
- Audit and settings: `audit.view`, `settings.view`, `settings.manage`

Permission keys are examples for the initial permission catalogue, not approved default grants. Implementation must normalize and document the final complete list before feature rollout and keep protected approval actions separate from ordinary create/update permissions.

## 4. Approved role boundaries

Role names do not substitute for granular checks. Implement explicit permission keys, resource/data-scope checks, and the following approved boundaries:

- **Owner:** full business and security authority, including Owner-only actions and final business-policy decisions.
- **Administrator:** broad operational administration within approved limits; cannot transfer ownership, remove the last Owner, or grant Owner-only authority to themselves or another non-Owner.
- **Manager:** may supervise day-to-day operations only within granted permissions; cannot approve discretionary discounts, refunds, or FX rates.
- **Sales Staff:** sales and customer work only as granted; no discount approval authority.
- **Inventory Staff:** receiving, counts, decant production, and stock-adjustment requests only as granted. See section 6 for stock-adjustment approval authority.
- **Accountant:** restricted to the data and actions in section 7; not general finance or commercial access.

The detailed default role-to-permission matrix remains OPEN. Do not replace it with labels such as “Full,” “Limited,” or “View,” and do not invent grants from a job title.

## 5. Combined-permission evaluation

For an authenticated, active user U, begin effective-permission resolution with:

`EffectivePermissions(U) = UNION(Permissions(role) for each active role assigned to U)`

Example: a staff member assigned Sales Staff and Inventory Staff receives the combined permissions of both roles. There is no role switching in the initial model.

Then apply active, unexpired direct per-user overrides. One active `DENY` for a permission denies it even when an active role or `ALLOW` would grant it. An `ALLOW` grants the permission only when no higher-level account/system restriction blocks access. A direct override never bypasses an Owner-only protection or a required approval workflow.

Rules:
- Inactive roles and inactive/revoked/expired assignments contribute no permissions.
- A permission not granted by an active role or `ALLOW` override is denied by default.
- Preserve one active override per user/permission, with reason, actor, timestamps, expiry/revocation, and history.
- Explicit high-risk approval requirements remain in force even if the requester has the underlying create permission.
- Changes to role assignments, role permissions, or overrides must take effect promptly; avoid long-lived cached authorization decisions.

## 6. Approved sensitive actions and separation of duties

The following rules are approved for v1 and must be enforced server-side:

| Action | Approved authority and restriction |
|---|---|
| Discretionary sales discount | Every discretionary discount requires explicit Owner or Administrator approval before commitment. Sales Staff and Manager cannot approve it. |
| Refund | Every refund requires Owner or Administrator approval regardless of amount. Manager and other staff cannot approve or post it. |
| Manual purchase FX entry | Owner and Administrator may enter and approve. Manager may enter a proposal only. Other staff are view-only. |
| Manual purchase FX approval | Only Owner or Administrator may approve. A Manager cannot approve their own or another user's proposed rate. Required pending approval blocks goods-receipt posting. |
| Stock adjustment | Inventory Staff may submit a reasoned request with count evidence. Manager approval is disabled until the Owner configures a threshold and measurement basis. Once configured, a Manager may approve eligible within-threshold adjustments; whether that approval must be independent of the request, count, or preparation is OPEN (O-025). Above-threshold adjustments require Owner or Administrator approval. |

Campaign activation and automatic discount application remain disabled while O-018 through O-020 are OPEN. Whether an Owner or Administrator may approve their own discretionary-discount or refund request is OPEN (O-024); do not enable a self-approval path until the Owner decides it. Do not introduce monetary thresholds, delegated approval limits, automatic promotion authority, margin rules, or other operational policies without an explicit Owner decision.

Where the workflow permits an Owner/Admin approval, record requester, approver, decision, timestamp, and reason or supporting evidence. Posted financial and inventory events remain immutable; corrections use the approved reversal, correction, or rework process.

## 7. Accountant data boundary

The Accountant role is intentionally narrower than general finance or commercial access.

**May be granted only for bookkeeping/reconciliation work:** payment records and references, settlement/reconciliation notes, expense drafts and receipts, posted expenses, cash-session totals if enabled, aggregate accounting totals by payment method or expense category, and aggregate revenue/expense/COGS summaries. Accounting exports must be purpose-specific and exclude customer identifiers and detailed commercial breakdowns.

**Denied by default:** customer identities/contact details/addresses and customer-level history; order-line/customer linkage; SKU or product performance; pricing, discounts, campaigns, and price history; supplier directory, negotiated terms, supplier price history, and detailed procurement analytics; detailed inventory, stock movements, decant-source allocation, SKU-level costs, margins, and profitability; staff/role/permission management; security or audit-log administration; and approval/posting of refunds, discounts, FX, stock adjustments, goods receipts, or inventory/decant movements.

Implement this boundary with server-side field filtering and purpose-built aggregate views. Do not fetch restricted data and merely hide it in the browser. View and export permissions are separate; every allowed export records actor, report type, filters, timestamp, and row count. A temporary exception requires Owner authorization, a reason, an expiry, audit history, and revocation when the task ends.

## 8. Data model

Recommended tables:

- `profiles`: application profile linked one-to-one with Supabase Auth user ID; includes display name, active status, and timestamps.
- `roles`: role ID, stable key, display name, description, system-role flag, active status, timestamps.
- `permissions`: permission ID, stable key, domain, description.
- `user_roles`: user ID, role ID, assigned-by user ID, assigned-at timestamp, optional expiry/revocation fields.
- `role_permissions`: role ID, permission ID, granted-by user ID, timestamps.
- `user_permission_overrides`: user ID, permission ID, `ALLOW` or `DENY` effect, reason, creator, timestamps, optional expiry/revocation fields.
- `audit_logs`: actor user ID, action key, entity type/ID, timestamp, structured change details, request/correlation metadata where appropriate.

Use foreign keys, unique constraints, indexes, and immutable audit semantics. Enforce one active override per user/permission while retaining historical revocation records. Do not store passwords in application tables; Supabase Auth manages credentials.

## 9. Enforcement requirements

- Authenticate with Supabase Auth.
- Resolve the authenticated user on the server; never trust a user ID supplied by the browser as proof of identity.
- Load active roles, assignments, permissions, and overrides from trusted database records.
- Check permission keys inside server actions/route handlers/domain services before executing business operations.
- Apply RLS to exposed tables and verify policies with tests for each role and multi-role combination.
- Do not assume a direct Drizzle PostgreSQL connection automatically carries the Supabase user's JWT/RLS context. The selected connection approach must explicitly preserve the intended security boundary.
- Never expose service-role keys or database credentials to the browser.
- Prevent users from changing their own role assignments or escalating their own permissions. Protect Owner-only actions, ownership transfer, and removal of the last Owner from ordinary role/override administration.
- Deny by default when identity, role, or permission resolution fails.

## 10. Audit and account lifecycle

Audit at minimum:
- Staff invitations, activation, deactivation, and profile changes
- Role creation, updates, assignment, revocation, permission changes, and per-user overrides
- Denied sensitive actions where useful
- Business-critical inventory, sales, payment, refund, expense, and settings operations

Each audit event should record actor, action, target, timestamp, and relevant structured before/after details. Audit records must not be editable or deletable by ordinary application users.

When staff leave:
- Deactivate their account and revoke sessions/access according to the authentication lifecycle.
- Revoke active role assignments.
- Preserve their actor references on historical transactions and audit logs.

## 11. Required acceptance tests

1. A Sales Staff user and an Inventory Staff user can perform only their explicitly granted actions.
2. A user with Sales Staff + Inventory Staff receives the union of both permission sets without switching roles.
3. A direct active `DENY` blocks a permission that an active role or `ALLOW` override would otherwise grant.
4. A user without an active role-derived or valid direct permission grant is denied through direct server/API requests. An inactive, revoked, or expired role assignment contributes no permissions and must not cancel a permission granted by another active role or valid direct override.
5. A staff member cannot grant themselves a higher role, permissions, overrides, Owner privileges, or approval authority; the last Owner cannot be removed through an ordinary administration flow.
6. Deactivated staff cannot authenticate or perform operations, while their historical records remain intact.
7. Every discretionary discount and every refund is rejected without Owner/Admin approval, regardless of amount.
8. Manager FX proposals cannot self-approve and block receipt posting until Owner/Admin approval.
9. Manager stock-adjustment approval remains denied until the Owner configures threshold and measurement basis; implementation does not infer the OPEN Manager self-approval/separation-of-duties policy.
10. Accountant restrictions hold in UI, direct server/API requests, and exports.
11. RLS and direct database access tests cannot bypass the intended access policy.
12. Role, override, deactivation, and permission changes take effect promptly and create auditable records.

## 12. OPEN authorization decisions

- Final detailed permission catalogue and exact default grants per role.
- Whether and how custom roles may be administered after the Owner approves the governing workflow.
- Whether an Owner or Administrator may approve their own discretionary-discount or refund request (O-024). Do not enable self-approval until the Owner decides it.
- The stock-adjustment threshold, measurement basis, variance scope, and whether a Manager approval must be independent of the request, count, or preparation (O-025).
- Any additional dual-approval policy beyond the approved discount, refund, FX, and stock-adjustment rules.
- Staff invitation, account recovery, and MFA configuration.
- The exact Drizzle/Supabase connection, RLS policies, and privileged-operation pattern.

Record any Owner decision in `DECISIONS_LOG.md`, update affected specifications, and test it before implementation.


---

## Founder-approved tenant and separation-of-duties addendum — 30 November 2026

### Tenant scope
All role assignments, permission overrides, staff memberships and business resources are scoped to organization_id. A user may eventually belong to multiple organizations; permissions are resolved within the selected, server-verified active membership. Platform SaaS operators are separate from tenant roles and have no implicit access to tenant business records.

### Confirmed approval rules
- POS cash sessions are mandatory; session opening/closing and cash movement permissions are distinct.
- Stock adjustment requester, counter, preparer and approver must be independent. Manager may approve only within an Owner-configured threshold. Until threshold and measurement basis exist, Owner/Administrator approval is required. Above threshold Owner/Admin.
- Supplier payment recording/allocation is separate from approval policy; do not invent an approval threshold.
- Partial shipment/dispatch is restricted to Manager, Administrator and Owner.
- Complaint/return authorization is Manager-led; Administrator/Owner may also authorize. Any refund remains Owner/Admin approval.
- Sales Staff, Manager, Administrator and Owner may verify payment evidence under the selected initial policy. Verification is not settlement or refund approval.
- COD remittance is recorded by staff and reviewed/approved by Manager/Admin/Owner.
- Sensitive requester cannot approve own request. No independent approver means pending, not bypass.

O-025 is resolved by the independence rule. O-014 is resolved: cash sessions required. Numeric stock threshold remains OPEN (O-011). O-024 does not authorize self-approval; default remains prohibited.
