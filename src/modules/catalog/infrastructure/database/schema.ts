import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import {
  appSchema,
  organizations,
  profiles,
} from "@/modules/access/infrastructure/database/schema";

/**
 * These are stored values, not role grants or pricing policy. Their initial
 * values are the Founder-approved merchandising and product dimensions.
 */
export const merchandisingSegment = appSchema.enum("merchandising_segment", [
  "UAE",
  "DESIGNER",
  "NICHE",
  "ULTRA_NICHE",
]);

export const productVariantType = appSchema.enum("product_variant_type", [
  "DECANT",
  "RETAIL_BOTTLE",
  "TESTER_BOTTLE",
  "DISCOVERY_SET",
  "PACKAGING_SUPPLY",
  "OTHER_SUPPLY",
]);

export const packagingType = appSchema.enum("packaging_type", [
  "RETAIL_BOX",
  "TESTER_BOX",
  "NO_BOX",
  "DECANT_ATOMIZER",
  "OTHER",
]);

export const productCondition = appSchema.enum("product_condition", [
  "SEALED",
  "OPENED",
  "USED",
  "DAMAGED",
]);

/** Tenant-scoped fragrance brands. Archived records retain historical links. */
export const brands = appSchema.table(
  "brands",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    name: text("name").notNull(),
    normalizedName: varchar("normalized_name", { length: 180 }).notNull(),
    country: varchar("country", { length: 120 }),
    archivedAt: timestamp("archived_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "brands_organization_id_organizations_id_fk",
    }),
    unique("brands_organization_id_id_unique").on(table.organizationId, table.id),
    unique("brands_organization_normalized_name_unique").on(
      table.organizationId,
      table.normalizedName,
    ),
    check("brands_name_not_blank_check", sql`length(btrim(${table.name})) > 0`),
  ],
);

/** Editable tenant-scoped business categories. No hierarchy is assumed. */
export const catalogCategories = appSchema.table(
  "catalog_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    name: text("name").notNull(),
    normalizedName: varchar("normalized_name", { length: 180 }).notNull(),
    description: text("description"),
    archivedAt: timestamp("archived_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "catalog_categories_organization_id_organizations_id_fk",
    }),
    unique("catalog_categories_organization_id_id_unique").on(table.organizationId, table.id),
    unique("catalog_categories_organization_normalized_name_unique").on(
      table.organizationId,
      table.normalizedName,
    ),
    check("catalog_categories_name_not_blank_check", sql`length(btrim(${table.name})) > 0`),
  ],
);

/** A fragrance identity is intentionally distinct from a sellable SKU. */
export const fragrances = appSchema.table(
  "fragrances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    brandId: uuid("brand_id").notNull(),
    name: text("name").notNull(),
    normalizedName: varchar("normalized_name", { length: 180 }).notNull(),
    segment: merchandisingSegment("segment").notNull(),
    concentration: varchar("concentration", { length: 120 }),
    scentFamily: varchar("scent_family", { length: 120 }),
    genderTarget: varchar("gender_target", { length: 120 }),
    description: text("description"),
    archivedAt: timestamp("archived_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "fragrances_organization_id_organizations_id_fk",
    }),
    foreignKey({
      columns: [table.organizationId, table.brandId],
      foreignColumns: [brands.organizationId, brands.id],
      name: "fragrances_organization_brand_fk",
    }),
    unique("fragrances_organization_id_id_unique").on(table.organizationId, table.id),
    unique("fragrances_brand_normalized_name_unique").on(
      table.organizationId,
      table.brandId,
      table.normalizedName,
    ),
    index("fragrances_organization_segment_index").on(table.organizationId, table.segment),
    check("fragrances_name_not_blank_check", sql`length(btrim(${table.name})) > 0`),
  ],
);

/** Multiple categories can classify one fragrance without collapsing the concepts. */
export const fragranceCategories = appSchema.table(
  "fragrance_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    fragranceId: uuid("fragrance_id").notNull(),
    categoryId: uuid("category_id").notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.fragranceId],
      foreignColumns: [fragrances.organizationId, fragrances.id],
      name: "fragrance_categories_organization_fragrance_fk",
    }),
    foreignKey({
      columns: [table.organizationId, table.categoryId],
      foreignColumns: [catalogCategories.organizationId, catalogCategories.id],
      name: "fragrance_categories_organization_category_fk",
    }),
    unique("fragrance_categories_organization_fragrance_category_unique").on(
      table.organizationId,
      table.fragranceId,
      table.categoryId,
    ),
  ],
);

/** Sellable or stock-managed SKU. Availability remains an inventory concern. */
export const productVariants = appSchema.table(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    fragranceId: uuid("fragrance_id"),
    sku: varchar("sku", { length: 100 }).notNull(),
    variantType: productVariantType("variant_type").notNull(),
    volumeMl: numeric("volume_ml", { precision: 10, scale: 3 }),
    packagingType: packagingType("packaging_type"),
    condition: productCondition("condition").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    archivedAt: timestamp("archived_at", { mode: "date", withTimezone: true }),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "product_variants_organization_id_organizations_id_fk",
    }),
    foreignKey({
      columns: [table.organizationId, table.fragranceId],
      foreignColumns: [fragrances.organizationId, fragrances.id],
      name: "product_variants_organization_fragrance_fk",
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [profiles.userId],
      name: "product_variants_created_by_profiles_user_id_fk",
    }),
    unique("product_variants_organization_id_id_unique").on(table.organizationId, table.id),
    unique("product_variants_organization_sku_unique").on(table.organizationId, table.sku),
    index("product_variants_organization_fragrance_index").on(
      table.organizationId,
      table.fragranceId,
    ),
    check("product_variants_sku_not_blank_check", sql`length(btrim(${table.sku})) > 0`),
    check(
      "product_variants_fragrance_required_for_fragrance_types_check",
      sql`${table.variantType} NOT IN ('DECANT', 'RETAIL_BOTTLE', 'TESTER_BOTTLE') OR ${table.fragranceId} IS NOT NULL`,
    ),
    check(
      "product_variants_volume_positive_check",
      sql`${table.volumeMl} IS NULL OR ${table.volumeMl} > 0`,
    ),
    check(
      "product_variants_decant_launch_volume_check",
      sql`${table.variantType} <> 'DECANT' OR ${table.volumeMl} IN (2, 5, 10, 30)`,
    ),
    check(
      "product_variants_active_archive_consistency_check",
      sql`${table.isActive} = (${table.archivedAt} IS NULL)`,
    ),
  ],
);

/** Immutable price-history rows; no margin or rounding policy is implied here. */
export const productPrices = appSchema.table(
  "product_prices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    variantId: uuid("variant_id").notNull(),
    amount: numeric("amount").notNull(),
    currency: varchar("currency", { length: 3 }).default("MMK").notNull(),
    validFrom: timestamp("valid_from", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    validTo: timestamp("valid_to", { mode: "date", withTimezone: true }),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.variantId],
      foreignColumns: [productVariants.organizationId, productVariants.id],
      name: "product_prices_organization_variant_fk",
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [profiles.userId],
      name: "product_prices_created_by_profiles_user_id_fk",
    }),
    index("product_prices_variant_valid_from_index").on(
      table.organizationId,
      table.variantId,
      table.validFrom,
    ),
    check("product_prices_amount_nonnegative_check", sql`${table.amount} >= 0`),
    check("product_prices_currency_mmk_check", sql`${table.currency} = 'MMK'`),
    check(
      "product_prices_validity_range_check",
      sql`${table.validTo} IS NULL OR ${table.validTo} > ${table.validFrom}`,
    ),
  ],
);
