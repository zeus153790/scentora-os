# Scentora OS — Product Requirements

**Status:** Founder-approved product baseline; remaining OPEN items are in `DECISIONS_LOG.md`.  
**Initial business:** Scentora by Zeus. **Long-term direction:** subscription SaaS for fragrance/decant businesses.

## Vision
Build a reliable operating system for fragrance retailers and decant sellers: catalogue, sourcing, purchasing, FX, inventory, decant production, POS, social orders, fulfillment, payments, customers, expenses and reporting. Initially serve one Scentora organization; architect the core for independent tenant businesses without redesign.

## Product principles
Correct stock, liquid volume, packaging, money and permissions before feature count. PostgreSQL is authoritative. Critical rules are server-side, transactional, concurrency-safe, idempotent where retried and audited. Posted financial/inventory events are immutable; corrections use reversals. Preserve historical product, price, discount, FX, cost and bundle snapshots. Every tenant is isolated.

## Users
Owner, Administrator, Manager, Sales Staff, Inventory Staff, Accountant; Fulfillment Staff may be added later. Owner may be sole launch user. Individual accounts only. Future platform operator is separate from tenant roles.

## Operating context
- Myanmar initial market; MMK base/reporting/customer-facing currency.
- Supplier currencies USD, THB, SGD, CNY, EUR.
- Channels: Facebook, Messenger, TikTok, Telegram, phone/manual and walk-in/POS.
- Launch decant sizes exactly 2ML, 5ML, 10ML and 30ML.
- Scentora segments UAE, Designer, Niche, Ultra-niche are editable internal merchandising categories, not origin/concentration/scent family/gender/quality.
- Retail, tester and decant variants are distinct.
- Same fragrance/size with different packaging is a distinct SKU, price, packaging consumption and cost snapshot.
- Discovery bundles are componentized; component stock and COGS remain traceable.
- Never invent product, packaging, compatibility, supplier, price, cost or margin data.

## V1 scope
Secure Owner/staff access; organization/membership foundation; RBAC/approvals/audit; catalogue/pricing/archive; packaging; suppliers/POs/partial receipts; manual FX approval; stock lots/ledger/reservations/counts/adjustments; physical bottle/liquid tracking; decant batches; POS with mandatory cash sessions; social orders; separate Sales/Orders/Payments/Fulfillment; supplier deposits/partial/multiple payments; COD/remittance/refunds; customers/communications; expenses/reconciliation; role-scoped reports/exports; component bundles. Campaigns draft/preview only until O-018–O-020 approved.

## Approved constraints
- One main inventory location initially; schema supports multiple.
- Block negative stock in normal operations.
- Archive products and suppliers; preserve history.
- POS cash sessions required: open/close, opening float, movements, expected/count close, variance and audit.
- Supplier deposits, partial and multiple payments with allocations/outstanding balances.
- Stock adjustments require independent approval. Manager only within Owner-configured threshold and independent of requester, counter and preparer. Until threshold/basis configured, Owner/Administrator approval required.
- Confirmed order prices are immutable snapshots; no silent repricing.
- Reservations default 24 hours from confirmation; Owner configurable; shipped quantities protected.
- Opened/used decants never resold; returns quarantine pending inspection.
- Refund based on original paid-price allocation, discounts and prior refunds, not current catalogue price.
- COD customer collection and courier remittance are separate.
- Operational sales are distinct from formal accounting revenue recognition.

## Deferred
Public storefront/customer portal, public signup, subscription billing, plan pricing/trials/usage metering, loyalty, native apps, multi-branch UI, courier API automation, advanced general ledger, automatic FX, crypto/P2P trading, AI forecasting and advanced marketing automation. Tenant ownership/isolation is not deferred.

## Acceptance for first operational release
Owner sign-in and inactive-user denial; cross-tenant isolation; direct server RBAC tests; catalogue/packaging history; FX-gated atomic receipt; stock ledger/no negative stock; no double bottle allocation; atomic decant completion; POS cash-session enforcement; distinct order/payment/shipment records; supplier payment allocation; independent approvals; clean migrations; security/concurrency/idempotency tests; backup restore; explicit Owner acceptance.

See Business Workflows, Module Specifications, Database Design, SaaS Multi-Tenancy, RBAC, Approval Workflows and Decisions Log.
