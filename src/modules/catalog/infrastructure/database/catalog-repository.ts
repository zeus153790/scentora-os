import "server-only";

import { and, eq, type ExtractTablesWithRelations } from "drizzle-orm";
import type { NodePgDatabase, NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgTransaction } from "drizzle-orm/pg-core";

import {
  auditLogs,
  brands,
  catalogCategories,
  fragranceCategories,
  fragrances,
  productPrices,
  productVariants,
} from "@/lib/database/schema";
import type {
  CatalogCommandRepository,
  CatalogCommandTransaction,
} from "@/modules/catalog/application/catalog-service";

type CatalogSchema = typeof import("@/lib/database/schema");
type CatalogDrizzleTransaction = PgTransaction<
  NodePgQueryResultHKT,
  CatalogSchema,
  ExtractTablesWithRelations<CatalogSchema>
>;
type CatalogDrizzleExecutor = CatalogDrizzleTransaction | NodePgDatabase<CatalogSchema>;

export class CatalogRecordNotFoundError extends Error {
  public constructor() {
    super("The requested catalogue record was not found in the active organization.");
    this.name = "CatalogRecordNotFoundError";
  }
}

/**
 * The trusted application runtime, not this module, owns connection checkout,
 * BEGIN/SET LOCAL context/rollback/release. This runner makes that dependency
 * explicit and prevents a catalogue command from opening an arbitrary pool.
 */
export interface CatalogTransactionRunner {
  execute<T>(operation: (transaction: CatalogDrizzleExecutor) => Promise<T>): Promise<T>;
}

/**
 * The repository contains only parameterized Drizzle operations. It receives
 * a transaction supplied by a verified server runtime; it never resolves
 * identity, opens a connection, or accepts browser tenant context.
 */
export function createCatalogCommandRepository(
  runner: CatalogTransactionRunner,
): CatalogCommandRepository {
  return {
    transaction: async <T>(operation: (transaction: CatalogCommandTransaction) => Promise<T>) =>
      runner.execute(async (transaction) => operation(createCatalogTransaction(transaction))),
  };
}

function createCatalogTransaction(transaction: CatalogDrizzleExecutor): CatalogCommandTransaction {
  return {
    archiveRecord: async (input) => {
      const archivedAt = new Date();
      let result: { id: string }[];

      switch (input.entityType) {
        case "brand":
          result = await transaction
            .update(brands)
            .set({ archivedAt })
            .where(and(eq(brands.id, input.id), eq(brands.organizationId, input.organizationId)))
            .returning({ id: brands.id });
          break;
        case "catalog_category":
          result = await transaction
            .update(catalogCategories)
            .set({ archivedAt })
            .where(
              and(
                eq(catalogCategories.id, input.id),
                eq(catalogCategories.organizationId, input.organizationId),
              ),
            )
            .returning({ id: catalogCategories.id });
          break;
        case "fragrance":
          result = await transaction
            .update(fragrances)
            .set({ archivedAt })
            .where(
              and(eq(fragrances.id, input.id), eq(fragrances.organizationId, input.organizationId)),
            )
            .returning({ id: fragrances.id });
          break;
        case "product_variant":
          result = await transaction
            .update(productVariants)
            .set({ archivedAt, isActive: false })
            .where(
              and(
                eq(productVariants.id, input.id),
                eq(productVariants.organizationId, input.organizationId),
              ),
            )
            .returning({ id: productVariants.id });
          break;
      }

      assertAffected(result);
    },
    createBrand: async (input) =>
      firstResult(
        await transaction
          .insert(brands)
          .values({
            country: input.country,
            name: input.name,
            normalizedName: input.normalizedName,
            organizationId: input.organizationId,
          })
          .returning({ id: brands.id }),
      ),
    createCategory: async (input) =>
      firstResult(
        await transaction
          .insert(catalogCategories)
          .values({
            description: input.description,
            name: input.name,
            normalizedName: input.normalizedName,
            organizationId: input.organizationId,
          })
          .returning({ id: catalogCategories.id }),
      ),
    createFragrance: async (input) => {
      const fragrance = firstResult(
        await transaction
          .insert(fragrances)
          .values({
            brandId: input.brandId,
            concentration: input.concentration,
            description: input.description,
            genderTarget: input.genderTarget,
            name: input.name,
            normalizedName: input.normalizedName,
            organizationId: input.organizationId,
            scentFamily: input.scentFamily,
            segment: input.segment,
          })
          .returning({ id: fragrances.id }),
      );

      await replaceFragranceCategories(
        transaction,
        input.organizationId,
        fragrance.id,
        input.categoryIds,
      );
      return fragrance;
    },
    createPrice: async (input) =>
      firstResult(
        await transaction
          .insert(productPrices)
          .values({
            amount: input.amount,
            createdBy: input.actorId,
            organizationId: input.organizationId,
            validFrom: input.validFrom,
            validTo: input.validTo,
            variantId: input.variantId,
          })
          .returning({ id: productPrices.id }),
      ),
    createVariant: async (input) =>
      firstResult(
        await transaction
          .insert(productVariants)
          .values({
            condition: input.condition,
            createdBy: input.actorId,
            fragranceId: input.fragranceId,
            organizationId: input.organizationId,
            packagingType: input.packagingType,
            sku: input.sku,
            variantType: input.variantType,
            volumeMl: input.volumeMl,
          })
          .returning({ id: productVariants.id }),
      ),
    updateBrand: async (input) => {
      assertAffected(
        await transaction
          .update(brands)
          .set({ country: input.country, name: input.name, normalizedName: input.normalizedName })
          .where(and(eq(brands.id, input.id), eq(brands.organizationId, input.organizationId)))
          .returning({ id: brands.id }),
      );
    },
    updateCategory: async (input) => {
      assertAffected(
        await transaction
          .update(catalogCategories)
          .set({
            description: input.description,
            name: input.name,
            normalizedName: input.normalizedName,
          })
          .where(
            and(
              eq(catalogCategories.id, input.id),
              eq(catalogCategories.organizationId, input.organizationId),
            ),
          )
          .returning({ id: catalogCategories.id }),
      );
    },
    updateFragrance: async (input) => {
      assertAffected(
        await transaction
          .update(fragrances)
          .set({
            brandId: input.brandId,
            concentration: input.concentration,
            description: input.description,
            genderTarget: input.genderTarget,
            name: input.name,
            normalizedName: input.normalizedName,
            scentFamily: input.scentFamily,
            segment: input.segment,
          })
          .where(
            and(eq(fragrances.id, input.id), eq(fragrances.organizationId, input.organizationId)),
          )
          .returning({ id: fragrances.id }),
      );
      await replaceFragranceCategories(
        transaction,
        input.organizationId,
        input.id,
        input.categoryIds,
      );
    },
    updateVariant: async (input) => {
      assertAffected(
        await transaction
          .update(productVariants)
          .set({
            condition: input.condition,
            fragranceId: input.fragranceId,
            packagingType: input.packagingType,
            sku: input.sku,
            variantType: input.variantType,
            volumeMl: input.volumeMl,
          })
          .where(
            and(
              eq(productVariants.id, input.id),
              eq(productVariants.organizationId, input.organizationId),
            ),
          )
          .returning({ id: productVariants.id }),
      );
    },
    writeAuditEvent: async (context, event) => {
      await transaction.insert(auditLogs).values({
        actionKey: event.actionKey,
        actorUserId: context.actorId,
        afterData: event.afterData,
        entityId: event.entityId,
        entityType: event.entityType,
        metadata: { module: "catalog" },
        organizationId: context.organizationId,
        outcome: "allowed",
        requestId: context.requestId,
      });
    },
  };
}

async function replaceFragranceCategories(
  transaction: CatalogDrizzleExecutor,
  organizationId: string,
  fragranceId: string,
  categoryIds: readonly string[],
): Promise<void> {
  await transaction
    .delete(fragranceCategories)
    .where(
      and(
        eq(fragranceCategories.organizationId, organizationId),
        eq(fragranceCategories.fragranceId, fragranceId),
      ),
    );

  if (categoryIds.length === 0) return;

  await transaction
    .insert(fragranceCategories)
    .values(categoryIds.map((categoryId) => ({ categoryId, fragranceId, organizationId })));
}

function firstResult(results: readonly { id: string }[]): { id: string } {
  const result = results[0];

  if (!result) {
    throw new CatalogRecordNotFoundError();
  }

  return result;
}

function assertAffected(results: readonly { id: string }[]): void {
  firstResult(results);
}
