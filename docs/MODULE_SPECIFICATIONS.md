# Scentora OS — Module Specifications

## Cross-module contract
Every tenant-owned record is scoped to organization_id. Stock records also reference a tenant-owned location. Commands derive actor/tenant from trusted server context, validate state and permission, execute transactionally and audit. Modules expose public services; no cross-module private repository access. Critical commands are idempotent and concurrency-safe. Posted history is immutable.

## Dependencies
Identity → Organizations/membership → Access control/audit/settings → Catalog/packaging → Suppliers/purchasing/FX → Inventory → Production → Sales/POS and Orders → Payments/Fulfillment/Returns → Expenses/Reporting → Promotions. SaaS billing is future platform scope.

## Module responsibilities and acceptance

1. **Identity:** Supabase Auth identity, profile, active state, invitations/recovery. No passwords in app DB, no public staff signup. Test inactive/unauthenticated denial and actor spoofing.
2. **Organizations:** tenant, membership, settings and locations. Start with one Scentora tenant/one main location; support multiple. Test cross-tenant access using two synthetic tenants.
3. **Access control:** tenant roles, permission catalog, assignments and overrides. Union grants, DENY wins, default deny, no self-escalation. Test direct server requests.
4. **Audit:** append-only sensitive-action events with tenant, actor, action, target, timestamp, outcome, reason, approval and safe before/after data. Ordinary users cannot alter.
5. **Catalog:** brands, fragrances, technical attributes, segments, variants, SKUs, price history and archive. Enforce 2/5/10/30ML; retail/tester/decant distinct.
6. **Packaging:** supply, designs, compatibility and consumption recipes. No invented designs/costs. Production consumption and historical costs traceable.
7. **Suppliers:** supplier records, contacts/terms with restricted scope, archive. History preserved; Accountant denied directory/negotiated terms by default.
8. **Purchasing/receiving:** PO, partial receipt, evidence, accepted/rejected quantities, obligations. PO creates no stock; receipt posting atomic/idempotent; FX pending blocks.
9. **FX:** manual proposal, approval, evidence and immutable snapshot. MMK per foreign unit; receipt date. Owner/Admin enter+approve; Manager propose only. Binance P2P optional indicative USDT/MMK only.
10. **Inventory:** location, lot, ledger, reservations, counts, adjustments, transfers, quarantine and availability. One location initially; no negative stock; bottle allocation protected; independent adjustment approvals.
11. **Production:** source bottle allocation, batch inputs/outputs, actual ml, packaging, wastage and cost. Only accepted output sellable; atomic/idempotent completion.
12. **Customers:** profile, contact channels and communications. Minimum necessary data, tenant scoped, restricted access/export.
13. **Orders:** order lines/status/revisions/cancellations/reservations. Confirmed price snapshots immutable; edits reasoned; insufficient stock preserves original state.
14. **Sales/POS:** completed sale snapshots, POS and cash sessions. Cash sessions mandatory; sale and stock/payment/drawer events consistent.
15. **Payments:** payment evidence/verification, allocations, COD, courier remittance, refunds/reconciliation. Refund Owner/Admin; original paid allocation basis; screenshot risk controls.
16. **Fulfillment:** shipments, lines, delivery attempts/evidence, complaint/return/inspection/replacement. Multiple shipments; dispatch Manager/Admin/Owner; opened decants never resold.
17. **Expenses/finance:** expense drafts/postings and operational reconciliation. O-010 approval policy open; formal accounting recognition not assumed.
18. **Bundles/promotions:** component bundles and campaign draft/preview. Atomic component stock/COGS. Prepacked stock and campaign activation remain disabled pending O-021 and O-018–020.
19. **Reporting:** tenant/role-scoped dashboards, reports and exports. Derive from authoritative records; audit exports; separate sales, payment, remittance, revenue, COGS and profit.
20. **Platform SaaS administration (future):** plans, subscriptions, entitlements, usage, tenant lifecycle and support grants. Separate from tenant roles; no public billing/onboarding at launch.

A module is complete only with approved requirements, schema/migrations, server authorization, tenant isolation, validation, transactions, audit, tests, failure UI, documentation and Owner acceptance.
