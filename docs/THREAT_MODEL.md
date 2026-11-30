# Scentora OS — Threat Model

## Assets
Tenant business records, catalogue/prices, supplier terms, stock/lots/liquid, production, orders/sales, payments/refunds/expenses/cash/FX, customer PII, credentials/sessions/secrets, private evidence, audit/exports/backups and availability.

## Actors and trust
Owner, Administrator, Manager, Sales, Inventory, Accountant, future platform support, external users/providers, compromised staff and malicious internet users. Browser and payloads untrusted. Tenant boundary is a security boundary.

## Threat register

| Threat | Required controls |
|---|---|
| Cross-tenant leak / guessed UUID | Verified tenant context, tenant filters, RLS/grants, composite FKs, negative tests |
| IDOR on order/customer/file | Object-level permission and tenant check on every request |
| Privilege escalation | Server-derived identity, protected roles, no self-grant, audit |
| Self-approval/collusion | Independent requester/approver; stock requester/counter/preparer separated; pending if no approver |
| Stock race/oversell | DB transaction, row locks/conditional update, constraints, concurrency tests |
| Duplicate sale/payment/refund/shipment | Tenant-scoped idempotency keys, unique constraints, immutable event |
| Forged payment screenshot | Distinguish evidence/verification/settlement, duplicate detection, reference/time/verifier, escalation |
| Cash drawer manipulation | Immutable drawer movements, expected/count reconciliation, reason and audit |
| SQLi/XSS/CSRF/session theft | Parameterized queries, validation, output encoding/CSP, CSRF defense, secure cookies |
| File/evidence exposure | Private bucket, object policies, tenant ownership, short-lived signed URLs |
| Destructive history edit | Archive master data, append-only posted records, reversals, restricted DB grants |
| Export abuse | Purpose-built views, separate export permission, audit, row limits |
| Secret leakage | Server-only env, secret scanning, rotation, no secrets in logs |
| Webhook replay/forgery | Signature, timestamp/replay window, schema validation, idempotency |
| Backup failure | Separate backups, restore rehearsal, access separation, runbook |

## High-risk workflows
Tenant resolution, role changes, receipt posting, reservation, production, POS/cash close, shipment, payment verification/allocation, refund, supplier payment allocation and exports require dedicated tests.

## Accepted residual risks
Owner accepts screenshot/receipt as initial payment verification evidence. This is not independent bank settlement proof. Maintain evidence/verified/disputed/settled distinctions, duplicate detection, references, verifier/time and escalation for suspicious/large cases. MFA is optional initially; encourage Owner/Admin MFA and prepare enforcement. Do not silently change approved policy; document residual risk.

## Incident response
Contain access, revoke sessions/rotate credentials, preserve evidence, identify affected tenants/data, notify Owner, restore safely, document impact and corrective actions. Incident contacts/severity/notification deadlines must be completed before production.

Review when adding signup, subscription billing, gateways, courier/messaging APIs, platform support, new uploads, tenant export/deletion or privileged DB functions.
