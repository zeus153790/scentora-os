import { describe, expect, it } from "vitest";

import {
  createProductPriceInputSchema,
  createProductVariantInputSchema,
  normalizeCatalogName,
  parseCreateProductPriceInput,
} from "@/modules/catalog/domain/catalog-commands";

const fragranceId = "10000000-0000-4000-8000-000000000001";

describe("catalogue command validation", () => {
  it("uses exact decimal strings for price values", () => {
    expect(createProductPriceInputSchema.safeParse({ amount: "12500.50" }).success).toBe(true);
    expect(createProductPriceInputSchema.safeParse({ amount: "12,500" }).success).toBe(false);
    expect(createProductPriceInputSchema.safeParse({ amount: "-1" }).success).toBe(false);
  });

  it("rejects a price validity range that ends before it starts", () => {
    expect(() =>
      parseCreateProductPriceInput({
        amount: "5000",
        validFrom: "2026-12-08T00:00:00.000Z",
        validTo: "2026-12-07T00:00:00.000Z",
      }),
    ).toThrow(/later than its start/i);
  });

  it("requires a fragrance and an approved size for decant SKUs", () => {
    expect(
      createProductVariantInputSchema.safeParse({
        condition: "SEALED",
        sku: "  sample-5  ",
        variantType: "DECANT",
        volumeMl: "5",
      }).success,
    ).toBe(false);

    const result = createProductVariantInputSchema.safeParse({
      condition: "SEALED",
      fragranceId,
      sku: "  sample-5  ",
      variantType: "DECANT",
      volumeMl: "5",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sku).toBe("SAMPLE-5");
    }
  });

  it("keeps normalized lookup values stable without changing visible product text", () => {
    expect(normalizeCatalogName("  Maison   Étoile  ")).toBe("maison étoile");
  });
});
