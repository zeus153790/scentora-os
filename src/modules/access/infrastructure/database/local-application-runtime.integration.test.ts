import { Client, Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  createLocalCatalogTransactionRunner,
  resolveLocalApplicationAccessContext,
  shutdownLocalApplicationPoolForTests,
} from "@/modules/access/infrastructure/database/local-application-runtime";
import { CatalogService } from "@/modules/catalog/application/catalog-service";
import { createCatalogCommandRepository } from "@/modules/catalog/infrastructure/database/catalog-repository";

const databaseUrl = process.env.TEST_DATABASE_URL;
const adminPool = new Pool({ connectionString: databaseUrl });
const describeDatabase = databaseUrl ? describe : describe.skip;

const ids = {
  organizationA: "10000000-0000-4000-8000-000000000001",
  organizationB: "10000000-0000-4000-8000-000000000002",
  userA: "00000000-0000-4000-8000-000000000001",
  userB: "00000000-0000-4000-8000-000000000002",
} as const;

describeDatabase("local application runtime migration", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalLocalMode = process.env.SCENTORA_LOCAL_APP_MODE;

  if (databaseUrl) {
    const localRuntimeUrl = new URL(databaseUrl);
    localRuntimeUrl.username = "scentora_app_login";
    localRuntimeUrl.password = "";
    process.env.DATABASE_URL = localRuntimeUrl.toString();
    process.env.SCENTORA_LOCAL_APP_MODE = "true";
  }

  beforeEach(async () => {
    await adminPool.query(`
      TRUNCATE TABLE app.organizations CASCADE;
      TRUNCATE TABLE auth.users CASCADE;
    `);
  });

  afterAll(async () => {
    await shutdownLocalApplicationPoolForTests();
    await adminPool.end();
    process.env.DATABASE_URL = originalDatabaseUrl;
    process.env.SCENTORA_LOCAL_APP_MODE = originalLocalMode;
  });

  it("bootstraps a verified subject and keeps security-definer helpers out of PUBLIC", async () => {
    await expect(
      asRole("authenticated", (client) => client.query("SELECT * FROM app.runtime_profile()")),
    ).rejects.toThrow(/permission denied/i);

    await seedVerifiedAuthUser(ids.userA);

    await asRuntime(ids.userA, undefined, async (client) => {
      const result = await client.query<{ organization_id: string }>(
        `SELECT app.bootstrap_initial_owner($1, $2, $3, $4) AS organization_id`,
        ["Founder", "Scentora by Zeus", "scentora-by-zeus", "80000000-0000-4000-8000-000000000001"],
      );
      expect(result.rows[0]?.organization_id).toBeTruthy();
    });

    const authMirror = await adminPool.query<{ id: string }>(
      "SELECT id FROM auth.users WHERE id = $1",
      [ids.userA],
    );
    expect(authMirror.rows).toEqual([{ id: ids.userA }]);
  });

  it("uses SET LOCAL context for tenant RLS and clears it before pool reuse", async () => {
    const organizationA = await bootstrapOwner();
    await adminPool.query(
      `INSERT INTO app.organizations (id, name, slug)
       VALUES ($1, 'Organization B', 'organization-b')`,
      [ids.organizationB],
    );
    await adminPool.query(
      `INSERT INTO auth.users (id) VALUES ($1)
       ON CONFLICT (id) DO NOTHING`,
      [ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.profiles (user_id, display_name) VALUES ($1, 'User B')`,
      [ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.organization_memberships (organization_id, user_id, status)
       VALUES ($1, $2, 'active')`,
      [ids.organizationB, ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.brands (organization_id, name, normalized_name)
       VALUES ($1, 'Tenant A Brand', 'tenant a brand'),
              ($2, 'Tenant B Brand', 'tenant b brand')`,
      [organizationA, ids.organizationB],
    );

    await expect(asLogin((client) => client.query("SELECT * FROM app.brands"))).rejects.toThrow(
      /permission denied/i,
    );
    await expect(
      asLogin((client) =>
        client.query("CREATE TABLE public.runtime_unapproved_object (id integer)"),
      ),
    ).rejects.toThrow(/permission denied/i);

    const runtimeClient = await createRuntimeClient();
    try {
      await runtimeClient.query("BEGIN");
      await runtimeClient.query("SET LOCAL ROLE scentora_app_runtime");
      await runtimeClient.query("SELECT set_config('app.actor_id', $1, true)", [ids.userA]);
      await runtimeClient.query("SELECT set_config('app.organization_id', $1, true)", [
        organizationA,
      ]);
      await runtimeClient.query("SELECT app.assert_active_runtime_membership()");
      const visibleBrands = await runtimeClient.query<{ name: string }>(
        "SELECT name FROM app.brands ORDER BY name",
      );
      expect(visibleBrands.rows).toEqual([{ name: "Tenant A Brand" }]);
      await runtimeClient.query("COMMIT");

      await runtimeClient.query("BEGIN");
      await runtimeClient.query("SET LOCAL ROLE scentora_app_runtime");
      const contextAfterReuse = await runtimeClient.query<{
        actor_id: string | null;
        organization_id: string | null;
      }>(
        `SELECT app.current_runtime_actor_id()::text AS actor_id,
                app.current_runtime_organization_id()::text AS organization_id`,
      );
      expect(contextAfterReuse.rows).toEqual([{ actor_id: null, organization_id: null }]);
      await expect(
        runtimeClient.query("SELECT app.assert_active_runtime_membership()"),
      ).rejects.toThrow(/active runtime membership/i);
      await runtimeClient.query("ROLLBACK");
    } finally {
      await runtimeClient.end();
    }
  });

  it("persists the browser catalogue workflow through the restricted runtime", async () => {
    const organizationId = await bootstrapOwner();
    const access = await resolveLocalApplicationAccessContext({ actorId: ids.userA });
    expect(access.organizationId).toBe(organizationId);
    expect(access.effectivePermissions).toEqual(
      new Set([
        "prices.update",
        "prices.view",
        "products.archive",
        "products.create",
        "products.update",
        "products.view",
      ]),
    );

    const service = new CatalogService(
      createCatalogCommandRepository(
        createLocalCatalogTransactionRunner({
          ...access,
          requestId: "80000000-0000-4000-8000-000000000010",
        }),
      ),
    );
    const brand = await service.createBrand(accessContext(access), {
      country: "France",
      name: "Maison Étoile",
    });
    const category = await service.createCategory(accessContext(access), { name: "Fresh" });
    const fragrance = await service.createFragrance(accessContext(access), {
      brandId: brand.id,
      categoryIds: [category.id],
      name: "Nocturne",
      segment: "NICHE",
    });
    const variant = await service.createVariant(accessContext(access), {
      condition: "SEALED",
      fragranceId: fragrance.id,
      sku: "etoile-nocturne-5",
      variantType: "DECANT",
      volumeMl: "5",
    });
    await service.createPrice(accessContext(access), variant.id, { amount: "12500.50" });

    const saved = await adminPool.query<{
      amount: string;
      organization_id: string;
      sku: string;
    }>(
      `SELECT price.amount::text, variant.organization_id::text, variant.sku
       FROM app.product_variants AS variant
       JOIN app.product_prices AS price
         ON price.organization_id = variant.organization_id AND price.variant_id = variant.id
       WHERE variant.id = $1`,
      [variant.id],
    );
    expect(saved.rows).toEqual([
      { amount: "12500.50", organization_id: organizationId, sku: "ETOILE-NOCTURNE-5" },
    ]);

    await expect(
      service.createVariant(accessContext(access), {
        condition: "SEALED",
        fragranceId: fragrance.id,
        sku: "etoile-nocturne-15",
        variantType: "DECANT",
        volumeMl: "15",
      }),
    ).rejects.toThrow(/2ML, 5ML, 10ML, and 30ML/i);
  });
});

function accessContext(access: Awaited<ReturnType<typeof resolveLocalApplicationAccessContext>>) {
  return {
    ...access,
    requestId: "80000000-0000-4000-8000-000000000010",
  };
}

async function bootstrapOwner(): Promise<string> {
  let organizationId = "";
  await seedVerifiedAuthUser(ids.userA);
  await asRuntime(ids.userA, undefined, async (client) => {
    const result = await client.query<{ organization_id: string }>(
      `SELECT app.bootstrap_initial_owner($1, $2, $3, $4) AS organization_id`,
      ["Founder", "Scentora by Zeus", "scentora-by-zeus", "80000000-0000-4000-8000-000000000001"],
    );
    organizationId = result.rows[0]?.organization_id ?? "";
  });
  return organizationId;
}

async function seedVerifiedAuthUser(userId: string): Promise<void> {
  await adminPool.query(
    `INSERT INTO auth.users (id)
     VALUES ($1)
     ON CONFLICT (id) DO NOTHING`,
    [userId],
  );
}

async function asLogin<T>(operation: (client: Client) => Promise<T>): Promise<T> {
  const client = await createRuntimeClient();
  try {
    return await operation(client);
  } finally {
    await client.end();
  }
}

async function asRuntime<T>(
  actorId: string,
  organizationId: string | undefined,
  operation: (client: Client) => Promise<T>,
): Promise<T> {
  const client = await createRuntimeClient();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE scentora_app_runtime");
    await client.query("SELECT set_config('app.actor_id', $1, true)", [actorId]);
    if (organizationId) {
      await client.query("SELECT set_config('app.organization_id', $1, true)", [organizationId]);
    }
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

async function asRole<T>(role: string, operation: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL ROLE ${role}`);
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

async function createRuntimeClient(): Promise<Client> {
  if (!databaseUrl) {
    throw new Error("TEST_DATABASE_URL is required for this integration helper");
  }
  const url = new URL(databaseUrl);
  url.username = "scentora_app_login";
  url.password = "";
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  return client;
}
