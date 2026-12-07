import { assertPermission, type PermissionKey } from "@/modules/access/domain/authorization";
import {
  createBrandInputSchema,
  createCatalogCategoryInputSchema,
  createFragranceInputSchema,
  createProductVariantInputSchema,
  archiveCatalogRecordInputSchema,
  catalogRecordIdSchema,
  updateBrandInputSchema,
  updateCatalogCategoryInputSchema,
  updateFragranceInputSchema,
  updateProductVariantInputSchema,
  normalizeCatalogName,
  parseCreateProductPriceInput,
  type CreateBrandInput,
  type CreateFragranceInput,
  type CreateProductVariantInput,
  type UpdateFragranceInput,
  type UpdateProductVariantInput,
} from "@/modules/catalog/domain/catalog-commands";

export const catalogPermission = {
  archive: "products.archive",
  create: "products.create",
  update: "products.update",
  view: "products.view",
  viewPrice: "prices.view",
  updatePrice: "prices.update",
} as const satisfies Record<string, PermissionKey>;

export interface CatalogCommandContext {
  readonly actorId: string;
  readonly effectivePermissions: ReadonlySet<PermissionKey>;
  readonly organizationId: string;
  readonly requestId: string;
}

export interface CatalogAuditEvent {
  readonly actionKey:
    | "catalog.brand.archived"
    | "catalog.brand.created"
    | "catalog.brand.updated"
    | "catalog.category.archived"
    | "catalog.category.created"
    | "catalog.category.updated"
    | "catalog.fragrance.archived"
    | "catalog.fragrance.created"
    | "catalog.fragrance.updated"
    | "catalog.variant.archived"
    | "catalog.variant.created"
    | "catalog.variant.updated"
    | "catalog.price.created";
  readonly afterData: Readonly<Record<string, string | number | boolean | null>>;
  readonly entityId: string;
  readonly entityType:
    | "brand"
    | "catalog_category"
    | "fragrance"
    | "product_variant"
    | "product_price";
}

export interface CatalogCommandTransaction {
  archiveRecord(input: {
    readonly entityType: "brand" | "catalog_category" | "fragrance" | "product_variant";
    readonly id: string;
    readonly organizationId: string;
  }): Promise<void>;
  createBrand(input: {
    readonly actorId: string;
    readonly country?: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly organizationId: string;
  }): Promise<{ readonly id: string }>;
  createCategory(input: {
    readonly description?: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly organizationId: string;
  }): Promise<{ readonly id: string }>;
  createFragrance(input: {
    readonly brandId: string;
    readonly categoryIds: readonly string[];
    readonly concentration?: string;
    readonly description?: string;
    readonly genderTarget?: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly organizationId: string;
    readonly scentFamily?: string;
    readonly segment: CreateFragranceInput["segment"];
  }): Promise<{ readonly id: string }>;
  createPrice(input: {
    readonly actorId: string;
    readonly amount: string;
    readonly organizationId: string;
    readonly validFrom?: Date;
    readonly validTo?: Date;
    readonly variantId: string;
  }): Promise<{ readonly id: string }>;
  createVariant(input: {
    readonly actorId: string;
    readonly condition: CreateProductVariantInput["condition"];
    readonly fragranceId?: string;
    readonly organizationId: string;
    readonly packagingType?: CreateProductVariantInput["packagingType"];
    readonly sku: string;
    readonly variantType: CreateProductVariantInput["variantType"];
    readonly volumeMl?: string;
  }): Promise<{ readonly id: string }>;
  updateBrand(input: {
    readonly country?: string;
    readonly id: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly organizationId: string;
  }): Promise<void>;
  updateCategory(input: {
    readonly description?: string;
    readonly id: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly organizationId: string;
  }): Promise<void>;
  updateFragrance(
    input: UpdateFragranceInput & {
      readonly normalizedName: string;
      readonly organizationId: string;
    },
  ): Promise<void>;
  updateVariant(
    input: UpdateProductVariantInput & {
      readonly organizationId: string;
    },
  ): Promise<void>;
  writeAuditEvent(context: CatalogCommandContext, event: CatalogAuditEvent): Promise<void>;
}

export interface CatalogCommandRepository {
  transaction<T>(operation: (transaction: CatalogCommandTransaction) => Promise<T>): Promise<T>;
}

/**
 * Application layer for catalogue writes. Its eventual database adapter must
 * run this transaction only after verified server identity, membership, and
 * RBAC resolution; browser input cannot provide the command context.
 */
export class CatalogService {
  public constructor(private readonly repository: CatalogCommandRepository) {}

  public async createBrand(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.create);
    const command = createBrandInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      const brand = await transaction.createBrand(toBrandInsert(context, command));
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.brand.created",
        afterData: { name: command.name },
        entityId: brand.id,
        entityType: "brand",
      });
      return brand;
    });
  }

  public async createCategory(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.create);
    const command = createCatalogCategoryInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      const category = await transaction.createCategory({
        ...command,
        normalizedName: normalizeCatalogName(command.name),
        organizationId: context.organizationId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.category.created",
        afterData: { name: command.name },
        entityId: category.id,
        entityType: "catalog_category",
      });
      return category;
    });
  }

  public async createFragrance(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.create);
    const command = createFragranceInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      const fragrance = await transaction.createFragrance({
        ...command,
        categoryIds: [...new Set(command.categoryIds)],
        normalizedName: normalizeCatalogName(command.name),
        organizationId: context.organizationId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.fragrance.created",
        afterData: { name: command.name, segment: command.segment },
        entityId: fragrance.id,
        entityType: "fragrance",
      });
      return fragrance;
    });
  }

  public async createVariant(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.create);
    const command = createProductVariantInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      const variant = await transaction.createVariant({
        ...command,
        actorId: context.actorId,
        organizationId: context.organizationId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.variant.created",
        afterData: {
          sku: command.sku,
          variantType: command.variantType,
          volumeMl: command.volumeMl ?? null,
        },
        entityId: variant.id,
        entityType: "product_variant",
      });
      return variant;
    });
  }

  public async createPrice(
    context: CatalogCommandContext,
    variantId: string,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.updatePrice);
    catalogRecordIdSchema.parse(variantId);
    const command = parseCreateProductPriceInput(input);

    return this.repository.transaction(async (transaction) => {
      const price = await transaction.createPrice({
        ...command,
        actorId: context.actorId,
        organizationId: context.organizationId,
        variantId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.price.created",
        afterData: { amount: command.amount, currency: "MMK" },
        entityId: price.id,
        entityType: "product_price",
      });
      return price;
    });
  }

  public async updateBrand(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.update);
    const command = updateBrandInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      await transaction.updateBrand({
        ...command,
        normalizedName: normalizeCatalogName(command.name),
        organizationId: context.organizationId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.brand.updated",
        afterData: { name: command.name },
        entityId: command.id,
        entityType: "brand",
      });
      return { id: command.id };
    });
  }

  public async updateCategory(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.update);
    const command = updateCatalogCategoryInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      await transaction.updateCategory({
        ...command,
        normalizedName: normalizeCatalogName(command.name),
        organizationId: context.organizationId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.category.updated",
        afterData: { name: command.name },
        entityId: command.id,
        entityType: "catalog_category",
      });
      return { id: command.id };
    });
  }

  public async updateFragrance(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.update);
    const command = updateFragranceInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      await transaction.updateFragrance({
        ...command,
        categoryIds: [...new Set(command.categoryIds)],
        normalizedName: normalizeCatalogName(command.name),
        organizationId: context.organizationId,
      });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.fragrance.updated",
        afterData: { name: command.name, segment: command.segment },
        entityId: command.id,
        entityType: "fragrance",
      });
      return { id: command.id };
    });
  }

  public async updateVariant(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.update);
    const command = updateProductVariantInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      await transaction.updateVariant({ ...command, organizationId: context.organizationId });
      await transaction.writeAuditEvent(context, {
        actionKey: "catalog.variant.updated",
        afterData: {
          sku: command.sku,
          variantType: command.variantType,
          volumeMl: command.volumeMl ?? null,
        },
        entityId: command.id,
        entityType: "product_variant",
      });
      return { id: command.id };
    });
  }

  public async archiveRecord(
    context: CatalogCommandContext,
    input: unknown,
  ): Promise<{ id: string }> {
    assertPermission(context.effectivePermissions, catalogPermission.archive);
    const command = archiveCatalogRecordInputSchema.parse(input);

    return this.repository.transaction(async (transaction) => {
      await transaction.archiveRecord({ ...command, organizationId: context.organizationId });
      await transaction.writeAuditEvent(context, {
        actionKey: archiveActionFor(command.entityType),
        afterData: { archived: true },
        entityId: command.id,
        entityType: command.entityType,
      });
      return { id: command.id };
    });
  }
}

function toBrandInsert(context: CatalogCommandContext, command: CreateBrandInput) {
  return {
    ...command,
    actorId: context.actorId,
    normalizedName: normalizeCatalogName(command.name),
    organizationId: context.organizationId,
  };
}

function archiveActionFor(
  entityType: "brand" | "catalog_category" | "fragrance" | "product_variant",
): CatalogAuditEvent["actionKey"] {
  switch (entityType) {
    case "brand":
      return "catalog.brand.archived";
    case "catalog_category":
      return "catalog.category.archived";
    case "fragrance":
      return "catalog.fragrance.archived";
    case "product_variant":
      return "catalog.variant.archived";
  }
}
