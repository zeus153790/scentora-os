export type GoodsReceiptPostingGate =
  | "purchase_order_required"
  | "approved_fx_required"
  | "runtime_not_available"
  | "ready_for_server_review";

export interface GoodsReceiptDraftReadiness {
  readonly purchaseOrderReference: string;
  readonly fxApproved: boolean;
  readonly runtimeAvailable: boolean;
}

/**
 * Provides a conservative, side-effect-free readiness result for the receipt
 * workspace. It deliberately does not post stock, calculate cost, or allow a
 * direct receipt: O-017 and landed-cost choices remain open.
 */
export function getGoodsReceiptPostingGate({
  purchaseOrderReference,
  fxApproved,
  runtimeAvailable,
}: GoodsReceiptDraftReadiness): GoodsReceiptPostingGate {
  if (purchaseOrderReference.trim().length === 0) return "purchase_order_required";
  if (!fxApproved) return "approved_fx_required";
  if (!runtimeAvailable) return "runtime_not_available";
  return "ready_for_server_review";
}
