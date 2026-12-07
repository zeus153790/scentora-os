import { describe, expect, it } from "vitest";

import { validateCatalogVariantDraft } from "@/modules/catalog/domain/catalog-variant";

describe("catalog variant launch constraints", () => {
  it.each([2, 5, 10, 30])("accepts the approved %iML decant volume", (volumeMl) => {
    const result = validateCatalogVariantDraft({
      fragranceName: "Draft fragrance",
      segment: "DESIGNER",
      variantType: "DECANT",
      volumeMl,
    });

    expect(result.success).toBe(true);
  });

  it("rejects a decant size that is not approved for launch", () => {
    const result = validateCatalogVariantDraft({
      fragranceName: "Draft fragrance",
      segment: "DESIGNER",
      variantType: "DECANT",
      volumeMl: 15,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("2ML, 5ML, 10ML, and 30ML");
    }
  });

  it("keeps a retail bottle distinct from a decant without inventing a size rule", () => {
    const result = validateCatalogVariantDraft({
      fragranceName: "Draft fragrance",
      segment: "NICHE",
      variantType: "RETAIL_BOTTLE",
    });

    expect(result.success).toBe(true);
  });
});
