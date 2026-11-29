# Scentora OS — Role-Based Access Control (RBAC) Specification

## 1. Purpose and principles

RBAC controls what each authenticated staff member may view or do in Scentora OS.

Core rules:
1. Every staff member uses an individual account. Never share accounts.
2. A user may have one or multiple active roles.
3. **Combined-permission model (approved):** effective permissions are the union of permissions granted by all active roles assigned to the user.
4. Authorization is enforced on the server for every protected action and at the database boundary where applicable. Frontend visibility is only a usability feature.
5. Apply least privilege: roles receive only the permissions needed for their duties.
6. Sensitive operations require explicit permissions and may require approval workflows.
7. Deactivating a staff account prevents future access but does not erase historical transactions or audit records.
8. Historical financial and inventory records must remain attributable to the user who performed the action.

## 2. Initial roles

The following built-in roles are the initial baseline. Role names and permission assignments should be configurable by an authorized Owner; custom roles can be added without changing application code.

| Role | Intended responsibility |
|---|---|
| Owner | Business owner; complete business authority and ownership-only actions |
| Administrator | User/account administration and system configuration within granted limits |
| Manager | Supervises day-to-day business operations and staff |
| Sales Staff | POS, customer records, and sales orders |
| Inventory Staff | Receiving, stock counts, stock movements, and decant production |
| Accountant | Expenses, payment reconciliation, cost and financial reporting |
| Fulfillment Staff | Order preparation, packing, and fulfillment/delivery updates |

The Owner role is protected. Administrators and other staff must not be able to grant themselves Owner privileges, transfer ownership, or perform owner-only operations.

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
- Fulfillment: `fulfillment.view`, `fulfillment.prepare`, `fulfillment.dispatch`, `fulfillment.update_delivery`
- Finance: `expenses.view`, `expenses.create`, `expenses.approve`, `costs.view`, `reports.financial`
- Audit and settings: `audit.view`, `settings.view`, `settings.manage`

Permission keys are examples for the initial permission catalogue; implementation should normalize and document the final complete list before feature rollout.

## 4. Initial role-to-permission policy

The following is a starting policy, not a substitute for granular permission checks:

| Domain | Owner | Admin | Manager | Sales | Inventory | Accountant | Fulfillment |
|---|---|---|---|---|---|---|---|
| Dashboard | Full | Full | Operational | Limited | Limited | Financial | Orders |
| POS and sales | Full | Full | Full | Create/manage per grants | None | View | None |
| Products and prices | Full | Full | Manage | View | Product/stock fields as granted | View costs as granted | View |
| Inventory | Full | Full | Full | View | Full operational | View | Limited |
| Decant production | Full | Full | Full | None | Full | View costing | None |
| Customers | Full | Full | Full | Manage | View | View | Limited |
| Expenses | Full | Limited | Limited | None | None | Full | None |
| Financial reports | Full | Limited | Limited | None | None | Full | None |
| Staff and roles | Full | Administer non-owner accounts within grants | View as granted | None | None | None | None |
| Settings | Full | Limited | None by default | None | None | None | None |
| Audit logs | Full | View as granted | View as granted | None | None | Limited | None |

The words Full, Limited, and View are explanatory summaries only. Implement access using explicit permission keys and resource-level rules. Do not encode these labels as authorization logic.

## 5. Combined-permission evaluation

For an active user U, calculate effective permissions as:

`EffectivePermissions(U) = UNION(Permissions(role) for each active role assigned to U)`

Example: a staff member assigned Sales Staff and Inventory Staff receives the combined permissions of both roles. There is no role switching in the initial model.

Rules:
- Inactive roles and inactive assignments contribute no permissions.
- A permission not granted by any active role is denied by default.
- Do not use an implicit deny from one role to cancel a grant from another role in v1.
- Explicit high-risk approval requirements remain in force even if the user has the underlying create permission.
- Changes to role assignments or role permissions must take effect promptly; avoid long-lived cached authorization decisions.

## 6. Sensitive actions and separation of duties

The following actions must have dedicated permissions and may require a second-person approval policy:
- Refunds and refund approvals
- High-value discounts or price overrides
- Inventory adjustments and write-offs
- Purchase approvals
- Expense approvals
- Voiding or reversing decant batches
- Editing historical or finalized financial records

The exact monetary thresholds and approval limits are business settings to be decided before enabling the relevant workflows. Do not invent default thresholds.

Where practical, the person who requests an approval should not approve their own request. Owner override, if supported, must be explicit and audited.

## 7. Data model

Recommended tables:

- `profiles`: application profile linked one-to-one with Supabase Auth user ID; includes display name, active status, and timestamps.
- `roles`: role ID, stable key, display name, description, system-role flag, active status, timestamps.
- `permissions`: permission ID, stable key, domain, description.
- `user_roles`: user ID, role ID, assigned-by user ID, assigned-at timestamp, optional expiry/revocation fields.
- `role_permissions`: role ID, permission ID, granted-by user ID, timestamps.
- `audit_logs`: actor user ID, action key, entity type/ID, timestamp, structured change details, request/correlation metadata where appropriate.

Use foreign keys, unique constraints, indexes, and immutable audit semantics. Do not store passwords in application tables; Supabase Auth manages credentials.

## 8. Enforcement requirements

- Authenticate with Supabase Auth.
- Resolve the authenticated user on the server; never trust a user ID supplied by the browser as proof of identity.
- Load active role assignments and permissions from trusted database records.
- Check permission keys inside server actions/route handlers/domain services before executing business operations.
- Apply RLS to exposed tables and verify policies with tests for each role and multi-role combination.
- Do not assume a direct Drizzle PostgreSQL connection automatically carries the Supabase user's JWT/RLS context. The selected connection approach must explicitly preserve the intended security boundary.
- Never expose service-role keys or database credentials to the browser.
- Prevent users from changing their own role assignments or escalating their own permissions unless an explicit Owner-authorized workflow allows it.
- Deny by default when identity, role, or permission resolution fails.

## 9. Audit and account lifecycle

Audit at minimum:
- Staff invitations, activation, deactivation, and profile changes
- Role creation, updates, assignment, revocation, and permission changes
- Denied sensitive actions where useful
- Business-critical inventory, sales, payment, refund, expense, and settings operations

Each audit event should record actor, action, target, timestamp, and relevant structured before/after details. Audit records must not be editable or deletable by ordinary application users.

When staff leave:
- Deactivate their account and revoke sessions/access according to the authentication lifecycle.
- Revoke active role assignments.
- Preserve their actor references on historical transactions and audit logs.

## 10. Required acceptance tests

1. A Sales Staff user can perform only granted sales/customer actions.
2. An Inventory Staff user can perform only granted inventory/decant actions.
3. A user with Sales Staff + Inventory Staff receives the union of both permission sets without switching roles.
4. A user without a permission is denied by server-side checks even if they call an endpoint directly.
5. Inactive role assignments grant no permissions.
6. A staff member cannot grant themselves a higher role or permissions.
7. Deactivated staff cannot authenticate or perform operations, while their historical records remain intact.
8. Sensitive actions enforce their dedicated permission and approval requirements.
9. RLS and direct database access tests cannot bypass the intended access policy.
10. Role/permission changes are reflected promptly in subsequent authorization decisions.

## 11. Open decisions before implementation

- Final detailed permission catalogue and exact default grants per role.
- Which actions require dual approval and who may approve.
- Monetary thresholds for discounts, refunds, purchase approvals, and expenses.
- Whether custom roles are editable by Owner only or also by a specifically authorized Administrator.
- Staff invitation and account recovery workflow.
