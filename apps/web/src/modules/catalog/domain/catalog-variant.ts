import { z } from "zod";

/**
 * Approved v1 merchandising segments. These are business-facing
 * classifications, not a substitute for fragrance origin, concentration, or
 * scent-family attributes.
 */
export const merchandisingSegments = ["UAE", "DESIGNER", "NICHE", "ULTRA_NICHE"] as const;

export const productVariantTypes = [
  "DECANT",
  "RETAIL_BOTTLE",
  "TESTER_BOTTLE",
  "DISCOVERY_SET",
  "PACKAGING_SUPPLY",
  "OTHER_SUPPLY",
] as const;

/** The Owner-approved launch decant sizes; no other decant size is valid in v1. */
export const launchDecantVolumesMl = [2, 5, 10, 30] as const;

export type ProductVariantType = (typeof productVariantTypes)[number];
export type MerchandisingSegment = (typeof merchandisingSegments)[number];

const catalogVariantDraftSchema = z
  .object({
    fragranceName: z.string().trim().min(1, "A fragrance name is required."),
    segment: z.enum(merchandisingSegments),
    variantType: z.enum(productVariantTypes),
    volumeMl: z.number().positive("Volume must be greater than zero.").optional(),
  })
  .superRefine((draft, context) => {
    if (draft.variantType !== "DECANT") return;

    if (draft.volumeMl === undefined) {
      context.addIssue({
        code: "custom",
        message: "A decant size is required.",
        path: ["volumeMl"],
      });
      return;
    }

    if (!launchDecantVolumesMl.includes(draft.volumeMl as (typeof launchDecantVolumesMl)[number])) {
      context.addIssue({
        code: "custom",
        message: "Launch decants are limited to 2ML, 5ML, 10ML, and 30ML.",
        path: ["volumeMl"],
      });
    }
  });

export type CatalogVariantDraft = z.infer<typeof catalogVariantDraftSchema>;

/**
 * Validates a client draft without assigning a SKU, a price, packaging, or
 * persistence behavior. Those details must come from approved business data
 * and a server command once the runtime adapter and module schema exist.
 */
export function validateCatalogVariantDraft(input: unknown) {
  return catalogVariantDraftSchema.safeParse(input);
}
