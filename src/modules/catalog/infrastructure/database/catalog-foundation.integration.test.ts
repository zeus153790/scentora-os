import { Client, Pool, type PoolClient } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  CatalogService,
  type CatalogCommandContext,
} from "@/modules/catalog/application/catalog-service";
import * as schema from "@/lib/database/schema";
import { createCatalogCommandRepository } from "@/modules/catalog/infrastructure/database/catalog-repository";

const databaseUrl = process.env.TEST_DATABASE_URL;
const adminPool = new Pool({ connectionString: databaseUrl });
const catalogDatabase = drizzle(adminPool, { schema });
type QueryableClient = Pick<PoolClient, "query">;
const describeDatabase = databaseUrl ? describe : describe.skip;

const ids = {
  brandA: "30000000-0000-4000-8000-000000000001",
  brandB: "30000000-0000-4000-8000-000000000002",
  categoryA: "40000000-0000-4000-8000-000000000001",
  fragranceA: "50000000-0000-4000-8000-000000000001",
  fragranceB: "50000000-0000-4000-8000-000000000002",
  organizationA: "10000000-0000-4000-8000-000000000001",
  organizationB: "10000000-0000-4000-8000-000000000002",
  priceA: "70000000-0000-4000-8000-000000000001",
  userA: "00000000-0000-4000-8000-000000000001",
  userB: "00000000-0000-4000-8000-000000000002",
  variantA: "60000000-0000-4000-8000-000000000001",
  variantB: "60000000-0000-4000-8000-000000000002",
} as const;

describeDatabase("catalogue foundation database migration", () => {
  beforeEach(async () => {
    await adminPool.query(`
      TRUNCATE TABLE app.organizations CASCADE;
      TRUNCATE TABLE auth.users CASCADE;
    `);
    await seedTenants();
  });

  afterAll(async () => {
    await adminPool.end();
  });

  it("preserves archived product history and enforces approved decant sizes", async () => {
    await seedCatalogueA();

    await expect(
      adminPool.query(
        `INSERT INTO app.product_variants (
          organization_id, fragrance_id, sku, variant_type, volume_ml, condition, created_by
        ) VALUES ($1, $2, 'A-DECANT-15', 'DECANT', 15, 'SEALED', $3)`,
        [ids.organizationA, ids.fragranceA, ids.userA],
      ),
    ).rejects.toThrow(/decant_launch_volume/i);

    await adminPool.query(
      `INSERT INTO app.product_variants (
        id, organization_id, fragrance_id, sku, variant_type, volume_ml, condition, created_by
      ) VALUES ($1, $2, $3, 'A-DECANT-5', 'DECANT', 5, 'SEALED', $4)`,
      [ids.variantA, ids.organizationA, ids.fragranceA, ids.userA],
    );
    await adminPool.query(
      `INSERT INTO app.product_prices (id, organization_id, variant_id, amount, created_by)
       VALUES ($1, $2, $3, 12500.50, $4)`,
      [ids.priceA, ids.organizationA, ids.variantA, ids.userA],
    );

    const archivedAt = new Date();
    await adminPool.query(
      `UPDATE app.product_variants
       SET archived_at = $1, is_active = false
       WHERE id = $2 AND organization_id = $3`,
      [archivedAt, ids.variantA, ids.organizationA],
    );

    const productHistory = await adminPool.query<{ archived_at: Date; amount: string }>(
      `SELECT variant.archived_at, price.amount::text AS amount
       FROM app.product_variants AS variant
       JOIN app.product_prices AS price
         ON price.organization_id = variant.organization_id
        AND price.variant_id = variant.id
       WHERE variant.id = $1`,
      [ids.variantA],
    );
    expect(productHistory.rows).toEqual([
      expect.objectContaining({ amount: "12500.50", archived_at: expect.any(Date) }),
    ]);

    await expect(
      adminPool.query("UPDATE app.product_prices SET amount = 1 WHERE id = $1", [ids.priceA]),
    ).rejects.toThrow(/price history is append-only/i);
    await expect(
      adminPool.query("DELETE FROM app.product_prices WHERE id = $1", [ids.priceA]),
    ).rejects.toThrow(/price history is append-only/i);

    await expect(
      adminPool.query("UPDATE app.product_variants SET is_active = true WHERE id = $1", [
        ids.variantA,
      ]),
    ).rejects.toThrow(/active_archive_consistency/i);
  });

  it("rejects cross-tenant catalogue relationships while allowing tenant-local SKU reuse", async () => {
    await seedCatalogueA();
    await adminPool.query(
      `INSERT INTO app.brands (id, organization_id, name, normalized_name)
       VALUES ($1, $2, 'Brand B', 'brand b')`,
      [ids.brandB, ids.organizationB],
    );
    await adminPool.query(
      `INSERT INTO app.fragrances (id, organization_id, brand_id, name, normalized_name, segment)
       VALUES ($1, $2, $3, 'Fragrance B', 'fragrance b', 'NICHE')`,
      [ids.fragranceB, ids.organizationB, ids.brandB],
    );

    await expect(
      adminPool.query(
        `INSERT INTO app.fragrances (organization_id, brand_id, name, normalized_name, segment)
         VALUES ($1, $2, 'Cross tenant fragrance', 'cross tenant fragrance', 'UAE')`,
        [ids.organizationB, ids.brandA],
      ),
    ).rejects.toThrow(/fragrances_organization_brand_fk/i);

    await adminPool.query(
      `INSERT INTO app.product_variants (
        id, organization_id, fragrance_id, sku, variant_type, volume_ml, condition, created_by
      ) VALUES ($1, $2, $3, 'REUSED-SKU', 'DECANT', 2, 'SEALED', $4)`,
      [ids.variantB, ids.organizationB, ids.fragranceB, ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.product_variants (
        organization_id, fragrance_id, sku, variant_type, volume_ml, condition, created_by
      ) VALUES ($1, $2, 'REUSED-SKU', 'DECANT', 2, 'SEALED', $3)`,
      [ids.organizationA, ids.fragranceA, ids.userA],
    );

    await expect(
      adminPool.query(
        `INSERT INTO app.product_variants (
          organization_id, fragrance_id, sku, variant_type, volume_ml, condition, created_by
        ) VALUES ($1, $2, 'CROSS-TENANT', 'DECANT', 2, 'SEALED', $3)`,
        [ids.organizationA, ids.fragranceB, ids.userA],
      ),
    ).rejects.toThrow(/product_variants_organization_fragrance_fk/i);
  });

  it("keeps catalogue tables unavailable to authenticated Data API clients by default", async () => {
    await seedCatalogueA();

    await expect(
      asAuthenticated(ids.userA, (client) => client.query("SELECT * FROM app.brands")),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      asAuthenticated(ids.userA, (client) =>
        client.query(
          `INSERT INTO app.brands (organization_id, name, normalized_name)
           VALUES ($1, 'Forbidden', 'forbidden')`,
          [ids.organizationA],
        ),
      ),
    ).rejects.toThrow(/permission denied/i);
  });

  it("persists a catalogue command sequence and immutable audit history in one local database", async () => {
    const service = new CatalogService(
      createCatalogCommandRepository({
        execute: async (operation) => catalogDatabase.transaction(operation),
      }),
    );
    const context = createCommandContext();
    const brand = await service.createBrand(context, { name: "Maison Étoile", country: "France" });
    const category = await service.createCategory(context, { name: "Fresh" });
    const fragrance = await service.createFragrance(context, {
      brandId: brand.id,
      categoryIds: [category.id],
      name: "Nocturne",
      segment: "NICHE",
    });
    const variant = await service.createVariant(context, {
      condition: "SEALED",
      fragranceId: fragrance.id,
      sku: "etoile-nocturne-5",
      variantType: "DECANT",
      volumeMl: "5",
    });
    const price = await service.createPrice(context, variant.id, { amount: "12500.50" });

    await service.archiveRecord(context, { entityType: "product_variant", id: variant.id });

    const saved = await adminPool.query<{
      archived_at: Date;
      amount: string;
      is_active: boolean;
      normalized_name: string;
      sku: string;
    }>(
      `SELECT brand.normalized_name, variant.sku, variant.archived_at, variant.is_active,
              price.amount::text AS amount
       FROM app.brands AS brand
       JOIN app.fragrances AS fragrance
         ON fragrance.organization_id = brand.organization_id AND fragrance.brand_id = brand.id
       JOIN app.product_variants AS variant
         ON variant.organization_id = fragrance.organization_id AND variant.fragrance_id = fragrance.id
       JOIN app.product_prices AS price
         ON price.organization_id = variant.organization_id AND price.variant_id = variant.id
       WHERE brand.id = $1 AND price.id = $2`,
      [brand.id, price.id],
    );
    expect(saved.rows).toEqual([
      expect.objectContaining({
        amount: "12500.50",
        archived_at: expect.any(Date),
        is_active: false,
        normalized_name: "maison étoile",
        sku: "ETOILE-NOCTURNE-5",
      }),
    ]);

    const auditActions = await adminPool.query<{ action_key: string }>(
      `SELECT action_key
       FROM app.audit_logs
       WHERE organization_id = $1
       ORDER BY occurred_at, action_key`,
      [ids.organizationA],
    );
    expect(auditActions.rows.map((row) => row.action_key).sort()).toEqual([
      "catalog.brand.created",
      "catalog.category.created",
      "catalog.fragrance.created",
      "catalog.price.created",
      "catalog.variant.archived",
      "catalog.variant.created",
    ]);
  });

  it("rolls back a failed multi-step command and its audit event", async () => {
    const service = new CatalogService(
      createCatalogCommandRepository({
        execute: async (operation) => catalogDatabase.transaction(operation),
      }),
    );
    const context = createCommandContext();
    await adminPool.query(
      `INSERT INTO app.brands (id, organization_id, name, normalized_name)
       VALUES ($1, $2, 'Brand A', 'brand a')`,
      [ids.brandA, ids.organizationA],
    );
    await adminPool.query(
      `INSERT INTO app.catalog_categories (id, organization_id, name, normalized_name)
       VALUES ($1, $2, 'Category B', 'category b')`,
      ["40000000-0000-4000-8000-000000000002", ids.organizationB],
    );

    await expect(
      service.createFragrance(context, {
        brandId: ids.brandA,
        categoryIds: ["40000000-0000-4000-8000-000000000002"],
        name: "Rejected cross-tenant category",
        segment: "UAE",
      }),
    ).rejects.toThrow(/failed query/i);

    const rejectedWork = await adminPool.query<{ count: string }>(
      `SELECT (
         (SELECT count(*) FROM app.fragrances WHERE organization_id = $1)
         + (SELECT count(*) FROM app.audit_logs WHERE organization_id = $1)
       )::text AS count`,
      [ids.organizationA],
    );
    expect(rejectedWork.rows[0]?.count).toBe("0");
  });
});

function createCommandContext(): CatalogCommandContext {
  return {
    actorId: ids.userA,
    effectivePermissions: new Set([
      "products.create",
      "products.update",
      "products.archive",
      "prices.update",
    ]),
    organizationId: ids.organizationA,
    requestId: "80000000-0000-4000-8000-000000000001",
  };
}

async function seedTenants(): Promise<void> {
  await adminPool.query("INSERT INTO auth.users (id) VALUES ($1), ($2)", [ids.userA, ids.userB]);
  await adminPool.query(
    `INSERT INTO app.profiles (user_id, display_name)
     VALUES ($1, 'Catalogue User A'), ($2, 'Catalogue User B')`,
    [ids.userA, ids.userB],
  );
  await adminPool.query(
    `INSERT INTO app.organizations (id, name, slug)
     VALUES ($1, 'Organization A', 'organization-a'), ($2, 'Organization B', 'organization-b')`,
    [ids.organizationA, ids.organizationB],
  );
  await adminPool.query(
    `INSERT INTO app.organization_memberships (organization_id, user_id, status)
     VALUES ($1, $2, 'active'), ($3, $4, 'active')`,
    [ids.organizationA, ids.userA, ids.organizationB, ids.userB],
  );
}

async function seedCatalogueA(): Promise<void> {
  await adminPool.query(
    `INSERT INTO app.brands (id, organization_id, name, normalized_name)
     VALUES ($1, $2, 'Brand A', 'brand a')`,
    [ids.brandA, ids.organizationA],
  );
  await adminPool.query(
    `INSERT INTO app.catalog_categories (id, organization_id, name, normalized_name)
     VALUES ($1, $2, 'Fresh', 'fresh')`,
    [ids.categoryA, ids.organizationA],
  );
  await adminPool.query(
    `INSERT INTO app.fragrances (id, organization_id, brand_id, name, normalized_name, segment)
     VALUES ($1, $2, $3, 'Fragrance A', 'fragrance a', 'DESIGNER')`,
    [ids.fragranceA, ids.organizationA, ids.brandA],
  );
  await adminPool.query(
    `INSERT INTO app.fragrance_categories (organization_id, fragrance_id, category_id)
     VALUES ($1, $2, $3)`,
    [ids.organizationA, ids.fragranceA, ids.categoryA],
  );
}

async function asAuthenticated<T>(
  userId: string,
  operation: (client: QueryableClient) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE authenticated");
    await client.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId]);
    const result = await operation(client);
    await client.query("ROLLBACK");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}
