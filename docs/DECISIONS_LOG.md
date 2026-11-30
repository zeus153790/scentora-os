# Scentora OS — Owner Decisions Log

**Status date:** 30 November 2026. Latest explicit Owner approval controls. OPEN items are not permission to invent policy.

## Approved decisions
- D-001: Internal operating system for Scentora by Zeus initially.
- D-002: One Scentora organization and one main location initially; architecture supports multiple tenants and locations.
- D-003: Social/online-first plus POS/walk-in.
- D-004: MMK base/reporting/customer-facing currency; D-005 supplier currencies USD, THB, SGD, CNY, EUR.
- D-006: Manual FX; receipt date; MMK per foreign-currency unit. D-007 Owner/Admin enter+approve; Manager proposes; others view. D-008 Binance P2P USDT/MMK indicative only, never auto-applied/no trading.
- D-009: Multiple roles combine; ALLOW/DENY overrides; DENY wins; default deny.
- D-010: All discretionary discounts require Owner/Admin approval. D-011: All refunds require Owner/Admin approval.
- D-012/013: Manager stock approval within Owner-configured threshold; otherwise Owner/Admin; until threshold/basis configured Owner/Admin only.
- D-014: Accountant restricted bookkeeping/reconciliation; sensitive customer/commercial data denied by default.
- D-015: Owner may be sole user; no dummy/shared accounts.
- D-016: Next.js, TypeScript, Supabase PostgreSQL/Auth/Storage, Drizzle, Zod, Tailwind, shadcn/ui, Vercel, GitHub. D-017 modular monolith/Postgres source of truth.
- D-018: Preserve www.nexamint.tech; app domain scentora.nexamint.tech.
- D-019: Posted inventory/financial events immutable; correct via reversals. D-020 NUMERIC/decimal-safe money, FX and ml.
- D-021: Launch sizes 2ML, 5ML, 10ML, 30ML only. D-022: UAE, Designer, Niche, Ultra-niche are editable internal merchandising segments. D-023: Different packaging for same fragrance/size is distinct SKU/cost/price. D-024: Component bundle stock/COGS traceable. D-025 campaigns desired with approval safeguards. D-026 UAE/Designer initial priorities are Owner observation, not proven forecast.
- D-027: Strong business-grade security. D-028 MFA optional for all staff initially; architecture supports future enforcement. D-029 strict requester/approver separation wherever practical; no silent self-approval.
- D-030: POS cash sessions required; staff open/close.
- D-031: One main location initially; multiple supported later.
- D-032: Block negative stock in normal operations.
- D-033: Archive products/suppliers; preserve history.
- D-034: Supplier deposits, partial and multiple payments with allocations.
- D-035: Manager adjustment approval within threshold only if independent of requester, counter and preparer.
- D-036: Foundation/security first, then dependency order.
- D-037: Future monthly subscription SaaS for independent fragrance/decant businesses; tenant isolation foundational; billing/onboarding deferred.
- D-038: Confirmed order prices immutable; authorized edits with reason/history; insufficient stock preserves original state.
- D-039: Multiple shipments/order; remaining quantities reserved; Manager/Admin/Owner dispatch; atomic stock deduction.
- D-040: Manager primary complaint/return authorization; inspection-first quarantine; opened/used decants never resold.
- D-041: Customer chooses refund or replacement of originally ordered item; Scentora pays replacement delivery for its fulfillment/delivery error.
- D-042: Refund based on original paid allocation, discounts and prior refunds, not current catalogue price.
- D-043: Screenshot/receipt accepted as initial verification evidence, with fraud/settlement controls. D-044 Sales/Manager/Admin/Owner may verify; independent review suspicious/disputed cases where practical.
- D-045: COD customer paid when courier confirms collection; courier remittance separate, reviewed by Manager/Admin/Owner.
- D-046: Manual courier workflow; track courier/tracking/dispatch/fee/status/recipient/evidence.
- D-047: 24h reservation default from confirmation; Owner-configurable; notify before expiry; staff request extension; Manager/Admin/Owner approves; shipped quantities protected.
- D-048: Facebook/Messenger/TikTok/Telegram/phone/manual; templates prepared, staff send manually.
- D-049: Order completes when all items delivered or otherwise resolved and required payment confirmed; cancellations retained.
- D-050: Operational sales separate from formal accounting revenue recognition.
- D-051: Reports include operational/payment/fulfillment/COD/refund/reconciliation; controlled/audited exports.

## Proposed, not approved
P-001 FIFO recommended for eligible lots. P-003 storefront, loyalty, native apps, courier automation and advanced GL deferred. P-004 separate production Supabase project. P-005 shared-schema tenant isolation with organization_id/RLS, subject to O-013 proof.

## Open decisions
O-001 landed cost allocation; O-002 recoverable tax; O-003 bottle presentation/residual value; O-004 wastage/fill tolerance; O-005 labor/overhead; O-006 MMK precision/rounding; O-007 return cost/supplier claims/write-off accounting; O-008 reservation reminder timing/extension limits/repeated expiry; O-009 payment method/provider/fees/overpayment/detail of deposit allocation/settlement accounting; O-010 expense approval; O-011 numeric stock threshold/basis/scope; O-012 MFA enrollment/recovery/enforcement and invitation; O-013 Drizzle/pooler/runtime role/RLS proof; O-015 customer retention/deletion/anonymization; O-016 backup frequency/RPO/RTO/retention/restore; O-017 direct receipts without PO; O-018 campaign authority; O-019 stacking/eligibility/limits; O-020 minimum margin/incomplete-cost behavior; O-021 pre-packed bundle stock; O-022 packaging designs/compatibility/sourcing; O-023 markup/target margin; O-024 any future narrow exception policy (default no self-approval); O-026 cash variance approval/denominations/close corrections; O-027 formal revenue recognition/chart of accounts/statutory reporting.

O-014 cash sessions is RESOLVED by D-030. O-025 Manager adjustment independence is RESOLVED by D-035. D-047 approves core reservation behavior, not all expiry edge cases. D-043/D-044 do not equate screenshot evidence with settlement.

## Deferred
Public signup, subscription plans/billing/trials/usage, platform support console, tenant deletion policy, public storefront/customer accounts, loyalty, multi-branch UI, native apps, courier automation, automatic FX/crypto, advanced GL and marketing automation.

## Change control
Record exact Owner decision, date, affected docs and implications. Update all affected specs. AI/developer recommendations never approve business policy.
