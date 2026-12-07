import { z } from "zod";
import type { PoolClient } from "pg";

import { assertPermission } from "@/modules/access/domain/authorization";
import type { AccessContext } from "@/modules/access/application/access-context";
import { catalogPermission } from "@/modules/catalog/application/catalog-service";
import {
  merchandisingSegments,
  productVariantTypes,
} from "@/modules/catalog/domain/catalog-variant";
import { runLocalApplicationRead } from "@/modules/access/infrastructure/database/local-application-runtime";

export const catalogViews = ["fragrances", "brands", "categories", "variants"] as const;
export type CatalogView = (typeof catalogViews)[number];

const catalogQuerySchema = z.object({
  includeArchived: z.boolean().default(false),
  page: z.number().int().positive().default(1),
  query: z.string().trim().max(120).default(""),
  segment: z.enum(merchandisingSegments).optional(),
  variantType: z.enum(productVariantTypes).optional(),
  view: z.enum(catalogViews).default("fragrances"),
});

export interface CatalogListQuery {
  readonly includeArchived: boolean;
  readonly page: number;
  readonly query: string;
  readonly segment?: (typeof merchandisingSegments)[number];
  readonly variantType?: (typeof productVariantTypes)[number];
  readonly view: CatalogView;
}

export interface CatalogReferenceOption {
  readonly id: string;
  readonly label: string;
}

export interface CatalogListItem {
  readonly archivedAt: Date | null;
  readonly detail: string | null;
  readonly editor: Readonly<Record<string, unknown>>;
  readonly id: string;
  readonly label: string;
  readonly metadata: readonly string[];
}

export interface CatalogListResult {
  readonly items: readonly CatalogListItem[];
  readonly page: number;
  readonly pageCount: number;
  readonly total: number;
}

export interface CatalogueWorkspaceData {
  readonly brands: readonly CatalogReferenceOption[];
  readonly categories: readonly CatalogReferenceOption[];
  readonly fragrances: readonly CatalogReferenceOption[];
  readonly list: CatalogListResult;
  readonly query: CatalogListQuery;
}

const pageSize = 20;

/**
 * Read side for the catalogue workspace. It accepts only an already-resolved
 * server access context, runs under the restricted role, and relies on the
 * runtime's transaction-local tenant context rather than browser identity.
 */
export async function loadCatalogueWorkspace(
  context: AccessContext,
  input: unknown,
): Promise<CatalogueWorkspaceData> {
  const query = catalogQuerySchema.parse(input);
  assertPermission(context.effectivePermissions, catalogPermission.view);
  assertPermission(context.effectivePermissions, catalogPermission.viewPrice);

  return runLocalApplicationRead(context, async (client) => {
    const [brands, categories, fragrances, list] = await Promise.all([
      selectReferences(client, "app.brands", context.organizationId),
      selectReferences(client, "app.catalog_categories", context.organizationId),
      selectFragranceReferences(client, context.organizationId),
      selectList(client, context.organizationId, query),
    ]);

    return { brands, categories, fragrances, list, query };
  });
}

async function selectReferences(
  client: PoolClient,
  table: "app.brands" | "app.catalog_categories",
  organizationId: string,
): Promise<readonly CatalogReferenceOption[]> {
  const result = await client.query<{ id: string; name: string }>(
    `SELECT id::text, name
     FROM ${table}
     WHERE organization_id = $1 AND archived_at IS NULL
     ORDER BY name
     LIMIT 500`,
    [organizationId],
  );

  return result.rows.map((row) => ({ id: row.id, label: row.name }));
}

async function selectFragranceReferences(
  client: PoolClient,
  organizationId: string,
): Promise<readonly CatalogReferenceOption[]> {
  const result = await client.query<{ brand_name: string; id: string; name: string }>(
    `SELECT fragrance.id::text, fragrance.name, brand.name AS brand_name
     FROM app.fragrances AS fragrance
     JOIN app.brands AS brand
       ON brand.organization_id = fragrance.organization_id AND brand.id = fragrance.brand_id
     WHERE fragrance.organization_id = $1 AND fragrance.archived_at IS NULL
     ORDER BY brand.name, fragrance.name
     LIMIT 500`,
    [organizationId],
  );

  return result.rows.map((row) => ({ id: row.id, label: `${row.brand_name} — ${row.name}` }));
}

async function selectList(
  client: PoolClient,
  organizationId: string,
  query: CatalogListQuery,
): Promise<CatalogListResult> {
  switch (query.view) {
    case "brands":
      return selectBrandList(client, organizationId, query);
    case "categories":
      return selectCategoryList(client, organizationId, query);
    case "variants":
      return selectVariantList(client, organizationId, query);
    case "fragrances":
      return selectFragranceList(client, organizationId, query);
  }
}

async function selectBrandList(
  client: PoolClient,
  organizationId: string,
  query: CatalogListQuery,
): Promise<CatalogListResult> {
  const result = await client.query<ListRow>(
    `SELECT brand.id::text,
            brand.name AS label,
            brand.country AS detail,
            brand.archived_at,
            ARRAY[]::text[] AS metadata,
            jsonb_build_object('country', brand.country) AS editor,
            count(*) OVER()::int AS total
     FROM app.brands AS brand
     WHERE brand.organization_id = $1
       AND ($2::boolean OR brand.archived_at IS NULL)
       AND ($3::text = '' OR brand.name ILIKE '%' || $3 || '%')
     ORDER BY brand.archived_at NULLS FIRST, brand.name
     LIMIT $4 OFFSET $5`,
    [organizationId, query.includeArchived, query.query, pageSize, pageOffset(query.page)],
  );

  return toListResult(result.rows, query.page);
}

async function selectCategoryList(
  client: PoolClient,
  organizationId: string,
  query: CatalogListQuery,
): Promise<CatalogListResult> {
  const result = await client.query<ListRow>(
    `SELECT category.id::text,
            category.name AS label,
            category.description AS detail,
            category.archived_at,
            ARRAY[]::text[] AS metadata,
            jsonb_build_object('description', category.description) AS editor,
            count(*) OVER()::int AS total
     FROM app.catalog_categories AS category
     WHERE category.organization_id = $1
       AND ($2::boolean OR category.archived_at IS NULL)
       AND ($3::text = '' OR category.name ILIKE '%' || $3 || '%')
     ORDER BY category.archived_at NULLS FIRST, category.name
     LIMIT $4 OFFSET $5`,
    [organizationId, query.includeArchived, query.query, pageSize, pageOffset(query.page)],
  );

  return toListResult(result.rows, query.page);
}

async function selectFragranceList(
  client: PoolClient,
  organizationId: string,
  query: CatalogListQuery,
): Promise<CatalogListResult> {
  const result = await client.query<ListRow>(
    `SELECT fragrance.id::text,
            fragrance.name AS label,
            brand.name AS detail,
            fragrance.archived_at,
            ARRAY_REMOVE(ARRAY[
              fragrance.segment::text,
              fragrance.concentration,
              fragrance.scent_family,
              fragrance.gender_target,
              category_names.names
            ], NULL) AS metadata,
            jsonb_build_object(
              'brandId', fragrance.brand_id::text,
              'categoryIds', COALESCE((
                SELECT jsonb_agg(fragrance_category.category_id::text)
                FROM app.fragrance_categories AS fragrance_category
                WHERE fragrance_category.organization_id = fragrance.organization_id
                  AND fragrance_category.fragrance_id = fragrance.id
              ), '[]'::jsonb),
              'concentration', fragrance.concentration,
              'description', fragrance.description,
              'genderTarget', fragrance.gender_target,
              'scentFamily', fragrance.scent_family,
              'segment', fragrance.segment::text
            ) AS editor,
            count(*) OVER()::int AS total
     FROM app.fragrances AS fragrance
     JOIN app.brands AS brand
       ON brand.organization_id = fragrance.organization_id AND brand.id = fragrance.brand_id
     LEFT JOIN LATERAL (
       SELECT string_agg(category.name, ', ' ORDER BY category.name) AS names
       FROM app.fragrance_categories AS fragrance_category
       JOIN app.catalog_categories AS category
         ON category.organization_id = fragrance_category.organization_id
        AND category.id = fragrance_category.category_id
       WHERE fragrance_category.organization_id = fragrance.organization_id
         AND fragrance_category.fragrance_id = fragrance.id
     ) AS category_names ON true
     WHERE fragrance.organization_id = $1
       AND ($2::boolean OR fragrance.archived_at IS NULL)
       AND ($3::text = '' OR fragrance.name ILIKE '%' || $3 || '%' OR brand.name ILIKE '%' || $3 || '%')
       AND ($4::app.merchandising_segment IS NULL OR fragrance.segment = $4)
     ORDER BY fragrance.archived_at NULLS FIRST, brand.name, fragrance.name
     LIMIT $5 OFFSET $6`,
    [
      organizationId,
      query.includeArchived,
      query.query,
      query.segment ?? null,
      pageSize,
      pageOffset(query.page),
    ],
  );

  return toListResult(result.rows, query.page);
}

async function selectVariantList(
  client: PoolClient,
  organizationId: string,
  query: CatalogListQuery,
): Promise<CatalogListResult> {
  const result = await client.query<ListRow>(
    `SELECT variant.id::text,
            variant.sku AS label,
            COALESCE(brand.name || ' — ' || fragrance.name, 'Non-fragrance item') AS detail,
            variant.archived_at,
            ARRAY_REMOVE(ARRAY[
              variant.variant_type::text,
              CASE WHEN variant.volume_ml IS NULL THEN NULL ELSE variant.volume_ml::text || ' ML' END,
              variant.condition::text,
              CASE WHEN current_price.amount IS NULL THEN NULL ELSE 'MMK ' || current_price.amount::text END
            ], NULL) AS metadata,
            jsonb_build_object(
              'condition', variant.condition::text,
              'fragranceId', variant.fragrance_id::text,
              'packagingType', variant.packaging_type::text,
              'priceHistory', COALESCE((
                SELECT jsonb_agg(
                  jsonb_build_object(
                    'amount', price.amount::text,
                    'validFrom', price.valid_from::text,
                    'validTo', price.valid_to::text
                  )
                  ORDER BY price.valid_from DESC, price.created_at DESC
                )
                FROM app.product_prices AS price
                WHERE price.organization_id = variant.organization_id
                  AND price.variant_id = variant.id
              ), '[]'::jsonb),
              'sku', variant.sku,
              'variantType', variant.variant_type::text,
              'volumeMl', variant.volume_ml::text
            ) AS editor,
            count(*) OVER()::int AS total
     FROM app.product_variants AS variant
     LEFT JOIN app.fragrances AS fragrance
       ON fragrance.organization_id = variant.organization_id AND fragrance.id = variant.fragrance_id
     LEFT JOIN app.brands AS brand
       ON brand.organization_id = fragrance.organization_id AND brand.id = fragrance.brand_id
     LEFT JOIN LATERAL (
       SELECT price.amount
       FROM app.product_prices AS price
       WHERE price.organization_id = variant.organization_id AND price.variant_id = variant.id
       ORDER BY price.valid_from DESC, price.created_at DESC
       LIMIT 1
     ) AS current_price ON true
     WHERE variant.organization_id = $1
       AND ($2::boolean OR variant.archived_at IS NULL)
       AND ($3::text = '' OR variant.sku ILIKE '%' || $3 || '%' OR fragrance.name ILIKE '%' || $3 || '%')
       AND ($4::app.product_variant_type IS NULL OR variant.variant_type = $4)
     ORDER BY variant.archived_at NULLS FIRST, variant.sku
     LIMIT $5 OFFSET $6`,
    [
      organizationId,
      query.includeArchived,
      query.query,
      query.variantType ?? null,
      pageSize,
      pageOffset(query.page),
    ],
  );

  return toListResult(result.rows, query.page);
}

interface ListRow {
  archived_at: Date | null;
  detail: string | null;
  editor: Record<string, unknown> | null;
  id: string;
  label: string;
  metadata: string[] | null;
  total: number;
}

function pageOffset(page: number): number {
  return (page - 1) * pageSize;
}

function toListResult(rows: readonly ListRow[], page: number): CatalogListResult {
  const total = rows[0]?.total ?? 0;

  return {
    items: rows.map((row) => ({
      archivedAt: row.archived_at,
      detail: row.detail,
      editor: row.editor ?? {},
      id: row.id,
      label: row.label,
      metadata: row.metadata ?? [],
    })),
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    total,
  };
}
