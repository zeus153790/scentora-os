import { describe, expect, it } from "vitest";

import { getGoodsReceiptPostingGate } from "@/modules/inventory/domain/goods-receipt";

describe("goods receipt draft readiness", () => {
  it("does not offer a direct receipt path while O-017 remains open", () => {
    expect(
      getGoodsReceiptPostingGate({
        purchaseOrderReference: "",
        fxApproved: true,
        runtimeAvailable: true,
      }),
    ).toBe("purchase_order_required");
  });

  it("requires approved FX before receipt posting can be reviewed", () => {
    expect(
      getGoodsReceiptPostingGate({
        purchaseOrderReference: "PO-001",
        fxApproved: false,
        runtimeAvailable: true,
      }),
    ).toBe("approved_fx_required");
  });

  it("does not claim a receipt can post without the secure runtime", () => {
    expect(
      getGoodsReceiptPostingGate({
        purchaseOrderReference: "PO-001",
        fxApproved: true,
        runtimeAvailable: false,
      }),
    ).toBe("runtime_not_available");
  });
});
