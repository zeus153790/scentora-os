CREATE TYPE "app"."merchandising_segment" AS ENUM('UAE', 'DESIGNER', 'NICHE', 'ULTRA_NICHE');--> statement-breakpoint
CREATE TYPE "app"."packaging_type" AS ENUM('RETAIL_BOX', 'TESTER_BOX', 'NO_BOX', 'DECANT_ATOMIZER', 'OTHER');--> statement-breakpoint
CREATE TYPE "app"."product_condition" AS ENUM('SEALED', 'OPENED', 'USED', 'DAMAGED');--> statement-breakpoint
CREATE TYPE "app"."product_variant_type" AS ENUM('DECANT', 'RETAIL_BOTTLE', 'TESTER_BOTTLE', 'DISCOVERY_SET', 'PACKAGING_SUPPLY', 'OTHER_SUPPLY');--> statement-breakpoint
CREATE TABLE "app"."brands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"normalized_name" varchar(180) NOT NULL,
	"country" varchar(120),
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brands_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "brands_organization_normalized_name_unique" UNIQUE("organization_id","normalized_name"),
	CONSTRAINT "brands_name_not_blank_check" CHECK (length(btrim("app"."brands"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."catalog_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"normalized_name" varchar(180) NOT NULL,
	"description" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_categories_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "catalog_categories_organization_normalized_name_unique" UNIQUE("organization_id","normalized_name"),
	CONSTRAINT "catalog_categories_name_not_blank_check" CHECK (length(btrim("app"."catalog_categories"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."fragrance_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"fragrance_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fragrance_categories_organization_fragrance_category_unique" UNIQUE("organization_id","fragrance_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "app"."fragrances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"brand_id" uuid NOT NULL,
	"name" text NOT NULL,
	"normalized_name" varchar(180) NOT NULL,
	"segment" "app"."merchandising_segment" NOT NULL,
	"concentration" varchar(120),
	"scent_family" varchar(120),
	"gender_target" varchar(120),
	"description" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fragrances_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "fragrances_brand_normalized_name_unique" UNIQUE("organization_id","brand_id","normalized_name"),
	CONSTRAINT "fragrances_name_not_blank_check" CHECK (length(btrim("app"."fragrances"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."product_prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"amount" numeric NOT NULL,
	"currency" varchar(3) DEFAULT 'MMK' NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"valid_to" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_prices_amount_nonnegative_check" CHECK ("app"."product_prices"."amount" >= 0),
	CONSTRAINT "product_prices_currency_mmk_check" CHECK ("app"."product_prices"."currency" = 'MMK'),
	CONSTRAINT "product_prices_validity_range_check" CHECK ("app"."product_prices"."valid_to" IS NULL OR "app"."product_prices"."valid_to" > "app"."product_prices"."valid_from")
);
--> statement-breakpoint
CREATE TABLE "app"."product_variants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"fragrance_id" uuid,
	"sku" varchar(100) NOT NULL,
	"variant_type" "app"."product_variant_type" NOT NULL,
	"volume_ml" numeric(10, 3),
	"packaging_type" "app"."packaging_type",
	"condition" "app"."product_condition" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_variants_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "product_variants_organization_sku_unique" UNIQUE("organization_id","sku"),
	CONSTRAINT "product_variants_sku_not_blank_check" CHECK (length(btrim("app"."product_variants"."sku")) > 0),
	CONSTRAINT "product_variants_fragrance_required_for_fragrance_types_check" CHECK ("app"."product_variants"."variant_type" NOT IN ('DECANT', 'RETAIL_BOTTLE', 'TESTER_BOTTLE') OR "app"."product_variants"."fragrance_id" IS NOT NULL),
	CONSTRAINT "product_variants_volume_positive_check" CHECK ("app"."product_variants"."volume_ml" IS NULL OR "app"."product_variants"."volume_ml" > 0),
	CONSTRAINT "product_variants_decant_launch_volume_check" CHECK ("app"."product_variants"."variant_type" <> 'DECANT' OR "app"."product_variants"."volume_ml" IN (2, 5, 10, 30)),
	CONSTRAINT "product_variants_active_archive_consistency_check" CHECK ("app"."product_variants"."is_active" = ("app"."product_variants"."archived_at" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."brands" ADD CONSTRAINT "brands_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."catalog_categories" ADD CONSTRAINT "catalog_categories_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fragrance_categories" ADD CONSTRAINT "fragrance_categories_organization_fragrance_fk" FOREIGN KEY ("organization_id","fragrance_id") REFERENCES "app"."fragrances"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fragrance_categories" ADD CONSTRAINT "fragrance_categories_organization_category_fk" FOREIGN KEY ("organization_id","category_id") REFERENCES "app"."catalog_categories"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fragrances" ADD CONSTRAINT "fragrances_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fragrances" ADD CONSTRAINT "fragrances_organization_brand_fk" FOREIGN KEY ("organization_id","brand_id") REFERENCES "app"."brands"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."product_prices" ADD CONSTRAINT "product_prices_organization_variant_fk" FOREIGN KEY ("organization_id","variant_id") REFERENCES "app"."product_variants"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."product_prices" ADD CONSTRAINT "product_prices_created_by_profiles_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."product_variants" ADD CONSTRAINT "product_variants_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."product_variants" ADD CONSTRAINT "product_variants_organization_fragrance_fk" FOREIGN KEY ("organization_id","fragrance_id") REFERENCES "app"."fragrances"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."product_variants" ADD CONSTRAINT "product_variants_created_by_profiles_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fragrances_organization_segment_index" ON "app"."fragrances" USING btree ("organization_id","segment");--> statement-breakpoint
CREATE INDEX "product_prices_variant_valid_from_index" ON "app"."product_prices" USING btree ("organization_id","variant_id","valid_from");--> statement-breakpoint
CREATE INDEX "product_variants_organization_fragrance_index" ON "app"."product_variants" USING btree ("organization_id","fragrance_id");--> statement-breakpoint

-- Catalogue master records keep a reliable modification timestamp while
-- archives preserve, rather than delete, historical references.
CREATE TRIGGER "brands_set_updated_at" BEFORE UPDATE ON "app"."brands" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "catalog_categories_set_updated_at" BEFORE UPDATE ON "app"."catalog_categories" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "fragrances_set_updated_at" BEFORE UPDATE ON "app"."fragrances" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();--> statement-breakpoint
CREATE TRIGGER "product_variants_set_updated_at" BEFORE UPDATE ON "app"."product_variants" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();--> statement-breakpoint

CREATE FUNCTION "app"."prevent_product_price_mutation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'product price history is append-only'
    USING ERRCODE = '55000';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "product_prices_prevent_mutation"
BEFORE UPDATE OR DELETE ON "app"."product_prices"
FOR EACH ROW EXECUTE FUNCTION "app"."prevent_product_price_mutation"();--> statement-breakpoint

-- These tables are not Data API objects at this stage. Leave them default
-- deny for anon/authenticated until the post-O-013 runtime and per-table
-- authorization design are explicitly reviewed.
REVOKE ALL ON "app"."brands" FROM PUBLIC, "anon", "authenticated";--> statement-breakpoint
REVOKE ALL ON "app"."catalog_categories" FROM PUBLIC, "anon", "authenticated";--> statement-breakpoint
REVOKE ALL ON "app"."fragrances" FROM PUBLIC, "anon", "authenticated";--> statement-breakpoint
REVOKE ALL ON "app"."fragrance_categories" FROM PUBLIC, "anon", "authenticated";--> statement-breakpoint
REVOKE ALL ON "app"."product_variants" FROM PUBLIC, "anon", "authenticated";--> statement-breakpoint
REVOKE ALL ON "app"."product_prices" FROM PUBLIC, "anon", "authenticated";--> statement-breakpoint

ALTER TABLE "app"."brands" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."brands" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."catalog_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."catalog_categories" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."fragrances" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."fragrances" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."fragrance_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."fragrance_categories" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."product_variants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."product_variants" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."product_prices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."product_prices" FORCE ROW LEVEL SECURITY;
