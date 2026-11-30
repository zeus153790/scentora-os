# Scentora OS — Testing Strategy

## Objective
Prove business correctness, tenant confidentiality, authorization, audit and safe failure—not merely rendering/build. Use isolated databases and synthetic data only.

## Layers
Static (TypeScript/lint/format/dependency/secret scans); unit (permission, pricing, refund, FX, reservation, state rules); integration (repositories, constraints, transactions, RLS/grants, storage, audit); contract (module/provider interfaces); E2E (operational journeys); security/abuse (IDOR, tenant escape, escalation, injection, XSS/CSRF, uploads, exports, rate limits); concurrency/retry; recovery/restore.

## Test fixtures
Synthetic tenant A/B, users by role, one user in multiple tenants, sample products/SKUs, stock lots, orders, payments, supplier obligations and evidence. Never use real customer/payment data in POC.

## Mandatory security tests
Unauthenticated/inactive denial; actor/tenant/role spoofing denied; cross-tenant reads/writes/joins/files/reports/exports/cache/jobs denied; cross-tenant FK rejected; multi-role union and DENY precedence; expired/revoked membership; no self-escalation/last Owner removal; Accountant sensitive data/export denied; RLS and grants tested separately; private storage; CSRF/XSS/SQLi/IDOR/rate-limit; audit immutable.

## Business tests
PO creates no stock; receipt accepted qty posts once and FX pending blocks; supplier partial payments allocate and balance; no negative stock under concurrency; reservations cannot oversell; retry idempotent; insufficient-stock order edit preserves original; price snapshots unchanged; production actual ml/packaging consumed once and only accepted output sellable; POS requires open cash session and reconciles; shipment qty cannot exceed remaining; COD collection/remittance distinct; refund cap and Owner/Admin approval; returns quarantine and opened decants never resold; archive preserves history; bundle shortage atomic; campaign activation denied while O-018–020 open.

## RLS test quality
For every exposed table, test SELECT/INSERT/UPDATE/DELETE allow and deny paths. Assert allowed writes return expected rows/effects. Distinguish grant denial from policy-filtered zero rows. Index policy predicates and review query plans.

## Concurrency/idempotency
Test simultaneous final-unit reservation, sale/production, duplicate command/webhook, payment allocation, dispatch and refund. Exactly one valid outcome; ledger and balances reconcile.

## Definition of done
Acceptance criteria pass; tests added/run; migration clean bootstrap/upgrade; security/tenant denials tested; failure/retry/concurrency handled; docs match behavior; diff contains no secrets/unrelated changes; exact commands/results reported; Owner accepts. Report tests not run; never claim success without output.
