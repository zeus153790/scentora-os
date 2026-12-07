import { z } from "zod";

import {
  launchDecantVolumesMl,
  merchandisingSegments,
  productVariantTypes,
} from "@/modules/catalog/domain/catalog-variant";

export const packagingTypes = [
  "RETAIL_BOX",
  "TESTER_BOX",
  "NO_BOX",
  "DECANT_ATOMIZER",
  "OTHER",
] as const;

export const productConditions = ["SEALED", "OPENED", "USED", "DAMAGED"] as const;

export const catalogRecordIdSchema = z.string().uuid();
const normalizedTextSchema = z.string().trim().min(1).max(180);
const optionalTextSchema = z.string().trim().min(1).max(4_000).optional();

/**
 * Decimal values cross the application boundary as canonical strings. This
 * avoids silently changing a money or ML value through JavaScript floating
 * point before PostgreSQL receives its NUMERIC representation.
 */
export const nonNegativeDecimalSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d+)?$/, "Enter a non-negative decimal value.");

export const createBrandInputSchema = z.object({
  country: z.string().trim().min(1).max(120).optional(),
  name: normalizedTextSchema,
});

export const updateBrandInputSchema = createBrandInputSchema.extend({
  id: catalogRecordIdSchema,
});

export const createCatalogCategoryInputSchema = z.object({
  description: optionalTextSchema,
  name: normalizedTextSchema,
});

export const updateCatalogCategoryInputSchema = createCatalogCategoryInputSchema.extend({
  id: catalogRecordIdSchema,
});

export const createFragranceInputSchema = z.object({
  brandId: catalogRecordIdSchema,
  categoryIds: z.array(catalogRecordIdSchema).max(50).default([]),
  concentration: z.string().trim().min(1).max(120).optional(),
  description: optionalTextSchema,
  genderTarget: z.string().trim().min(1).max(120).optional(),
  name: normalizedTextSchema,
  scentFamily: z.string().trim().min(1).max(120).optional(),
  segment: z.enum(merchandisingSegments),
});

export const updateFragranceInputSchema = createFragranceInputSchema.extend({
  id: catalogRecordIdSchema,
});

const productVariantFieldsSchema = z.object({
  condition: z.enum(productConditions),
  fragranceId: catalogRecordIdSchema.optional(),
  packagingType: z.enum(packagingTypes).optional(),
  sku: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .transform((value) => value.toLocaleUpperCase("en-US")),
  variantType: z.enum(productVariantTypes),
  volumeMl: nonNegativeDecimalSchema.optional(),
});

function withProductVariantRules<T extends z.ZodType>(schema: T) {
  return schema.superRefine((input, context) => {
    const variant = input as z.infer<typeof productVariantFieldsSchema>;
    const fragranceVariant = ["DECANT", "RETAIL_BOTTLE", "TESTER_BOTTLE"] as const;

    if (fragranceVariant.includes(variant.variantType as (typeof fragranceVariant)[number])) {
      if (!variant.fragranceId) {
        context.addIssue({
          code: "custom",
          message: "A fragrance is required for retail, tester, and decant variants.",
          path: ["fragranceId"],
        });
      }
    }

    if (variant.variantType !== "DECANT") return;

    if (!variant.volumeMl) {
      context.addIssue({
        code: "custom",
        message: "A decant size is required.",
        path: ["volumeMl"],
      });
      return;
    }

    if (
      !launchDecantVolumesMl.includes(
        Number(variant.volumeMl) as (typeof launchDecantVolumesMl)[number],
      )
    ) {
      context.addIssue({
        code: "custom",
        message: "Launch decants are limited to 2ML, 5ML, 10ML, and 30ML.",
        path: ["volumeMl"],
      });
    }
  });
}

export const createProductVariantInputSchema = withProductVariantRules(productVariantFieldsSchema);

export const updateProductVariantInputSchema = withProductVariantRules(
  productVariantFieldsSchema.extend({ id: catalogRecordIdSchema }),
);

export const createProductPriceInputSchema = z.object({
  amount: nonNegativeDecimalSchema,
  validFrom: z.coerce.date().optional(),
  validTo: z.coerce.date().optional(),
});

export const archiveCatalogRecordInputSchema = z.object({
  entityType: z.enum(["brand", "catalog_category", "fragrance", "product_variant"]),
  id: catalogRecordIdSchema,
});

export type CreateBrandInput = z.infer<typeof createBrandInputSchema>;
export type CreateCatalogCategoryInput = z.infer<typeof createCatalogCategoryInputSchema>;
export type CreateFragranceInput = z.infer<typeof createFragranceInputSchema>;
export type CreateProductPriceInput = z.infer<typeof createProductPriceInputSchema>;
export type CreateProductVariantInput = z.infer<typeof createProductVariantInputSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandInputSchema>;
export type UpdateCatalogCategoryInput = z.infer<typeof updateCatalogCategoryInputSchema>;
export type UpdateFragranceInput = z.infer<typeof updateFragranceInputSchema>;
export type UpdateProductVariantInput = z.infer<typeof updateProductVariantInputSchema>;

/** Stable, database-independent display/uniqueness normalization. */
export function normalizeCatalogName(value: string): string {
  return value.trim().normalize("NFKC").replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

export function parseCreateProductPriceInput(input: unknown): CreateProductPriceInput {
  const parsed = createProductPriceInputSchema.parse(input);

  if (parsed.validFrom && parsed.validTo && parsed.validTo <= parsed.validFrom) {
    throw new z.ZodError([
      {
        code: "custom",
        input,
        message: "A price end time must be later than its start time.",
        path: ["validTo"],
      },
    ]);
  }

  return parsed;
}
