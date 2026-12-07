import { describe, expect, it, vi } from "vitest";

import {
  CatalogService,
  type CatalogCommandContext,
  type CatalogCommandRepository,
  type CatalogCommandTransaction,
} from "@/modules/catalog/application/catalog-service";
import { AuthorizationError } from "@/modules/access/domain/authorization";

const context: CatalogCommandContext = {
  actorId: "00000000-0000-4000-8000-000000000001",
  effectivePermissions: new Set([
    "products.create",
    "products.update",
    "products.archive",
    "prices.update",
  ]),
  organizationId: "10000000-0000-4000-8000-000000000001",
  requestId: "20000000-0000-4000-8000-000000000001",
};

describe("CatalogService", () => {
  it("requires a product-create grant before the repository transaction starts", async () => {
    const repository = createRepository();
    const service = new CatalogService(repository.repository);

    await expect(
      service.createBrand({ ...context, effectivePermissions: new Set() }, { name: "A Brand" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    expect(repository.transaction).not.toHaveBeenCalled();
  });

  it("creates a brand and its audit event inside one repository transaction", async () => {
    const repository = createRepository();
    const service = new CatalogService(repository.repository);

    await expect(service.createBrand(context, { name: "  Maison   Étoile " })).resolves.toEqual({
      id: "30000000-0000-4000-8000-000000000001",
    });

    expect(repository.transaction).toHaveBeenCalledTimes(1);
    expect(repository.transactionState.createBrand).toHaveBeenCalledWith({
      actorId: context.actorId,
      name: "Maison   Étoile",
      normalizedName: "maison étoile",
      organizationId: context.organizationId,
    });
    expect(repository.transactionState.writeAuditEvent).toHaveBeenCalledWith(
      context,
      expect.objectContaining({
        actionKey: "catalog.brand.created",
        entityId: "30000000-0000-4000-8000-000000000001",
      }),
    );
  });

  it("records an archive audit event only after an authorized archive command", async () => {
    const repository = createRepository();
    const service = new CatalogService(repository.repository);

    await expect(
      service.archiveRecord(context, {
        entityType: "product_variant",
        id: "60000000-0000-4000-8000-000000000001",
      }),
    ).resolves.toEqual({ id: "60000000-0000-4000-8000-000000000001" });

    expect(repository.transactionState.archiveRecord).toHaveBeenCalledWith({
      entityType: "product_variant",
      id: "60000000-0000-4000-8000-000000000001",
      organizationId: context.organizationId,
    });
    expect(repository.transactionState.writeAuditEvent).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ actionKey: "catalog.variant.archived" }),
    );
  });

  it("validates edited variants before opening their transaction", async () => {
    const repository = createRepository();
    const service = new CatalogService(repository.repository);

    await expect(
      service.updateVariant(context, {
        condition: "SEALED",
        fragranceId: "50000000-0000-4000-8000-000000000001",
        id: "60000000-0000-4000-8000-000000000001",
        sku: "INVALID-DECANT",
        variantType: "DECANT",
        volumeMl: "15",
      }),
    ).rejects.toThrow(/2ML, 5ML, 10ML, and 30ML/i);
    expect(repository.transaction).not.toHaveBeenCalled();
  });
});

function createRepository(): {
  readonly repository: CatalogCommandRepository;
  readonly transaction: ReturnType<typeof vi.fn>;
  readonly transactionState: CatalogCommandTransaction;
} {
  const transactionState: CatalogCommandTransaction = {
    archiveRecord: vi.fn().mockResolvedValue(undefined),
    createBrand: vi.fn().mockResolvedValue({ id: "30000000-0000-4000-8000-000000000001" }),
    createCategory: vi.fn().mockResolvedValue({ id: "40000000-0000-4000-8000-000000000001" }),
    createFragrance: vi.fn().mockResolvedValue({ id: "50000000-0000-4000-8000-000000000001" }),
    createPrice: vi.fn().mockResolvedValue({ id: "70000000-0000-4000-8000-000000000001" }),
    createVariant: vi.fn().mockResolvedValue({ id: "60000000-0000-4000-8000-000000000001" }),
    updateBrand: vi.fn().mockResolvedValue(undefined),
    updateCategory: vi.fn().mockResolvedValue(undefined),
    updateFragrance: vi.fn().mockResolvedValue(undefined),
    updateVariant: vi.fn().mockResolvedValue(undefined),
    writeAuditEvent: vi.fn().mockResolvedValue(undefined),
  };
  const transaction = vi.fn();
  const repository: CatalogCommandRepository = {
    transaction: async <T>(
      operation: (state: CatalogCommandTransaction) => Promise<T>,
    ): Promise<T> => {
      transaction();
      return operation(transactionState);
    },
  };

  return { repository, transaction, transactionState };
}
