# Scentora OS — Approval Workflows

## Common lifecycle
Draft/request → validate actor/tenant/resource/state/evidence → pending (not posted) → independent review → approve/reject with reason → revalidate and execute atomically → audit. Recheck threshold, stock, balance and state at execution. Posted action corrected only by reversal/adjustment.

## Separation of duties
Requester cannot approve own sensitive request. For stock adjustments, approver must also differ from requester, counter and preparer. If one person performs multiple roles in the chain, they are not independent. If no eligible approver, keep request pending. No silent bypass or emergency exception is approved.

## Authority matrix

| Action | Request/prepare | Approver |
|---|---|---|
| Discretionary discount | Sales/authorized staff | Owner or Administrator |
| Refund | Staff request | Owner or Administrator |
| FX | Owner/Admin; Manager proposal | Owner or Administrator; Manager cannot self-approve |
| Stock adjustment | Inventory/authorized staff | Manager within Owner threshold if independent; otherwise Owner/Admin |
| Partial shipment/dispatch | Authorized operator | Manager/Admin/Owner |
| COD remittance | Staff records | Manager/Admin/Owner review |
| Complaint/return | Sales submits | Manager primary; Admin/Owner may authorize |
| Expense | Staff draft | OPEN O-010 |
| Cash variance | Closer records | Detailed approval OPEN O-026 |

## Thresholds
Owner configures stock threshold value, unit/basis, scope and effective date. Until configured all stock adjustments require Owner/Admin. Manager cannot approve above threshold. No numeric default may be invented.

## Discount/refund
Discount request stores original price, proposed discount/final price, reason, requester and order/sale. Approval required before commit. Refund links original payment allocation, amount paid, discounts, prior refunds, reason, evidence and preferred method. Refund <= eligible original paid allocation less previous refunds. Prefer original method; record exception reason. Owner/Admin approves. Idempotency prevents duplicate execution.

## Payment evidence
Evidence submitted, verified, disputed and settled are distinct. Screenshot accepted under Owner's initial policy, not independent proof of bank settlement. Record method/amount/reference/date/verifier/evidence. Flag duplicates/mismatches; independent review suspicious/large/disputed cases.

## Audit fields
Tenant, request/action, entity, requester, counter/preparer, approver, timestamps, status, reason, evidence, proposed values, threshold/policy version and resulting transaction IDs.

## Fail closed
Unauthorized actor denied; self-approval denied; missing threshold routes to Owner/Admin; threshold exceeded routes Owner/Admin; stale resource revalidated; duplicate execution idempotent; no independent approver means pending.
