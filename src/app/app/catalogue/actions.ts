"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { AuthorizationError } from "@/modules/access/domain/authorization";
import { requireAuthenticatedActor } from "@/modules/access/server/require-actor";
import {
  LocalApplicationRuntimeError,
  createLocalCatalogTransactionRunner,
  resolveLocalApplicationAccessContext,
} from "@/modules/access/infrastructure/database/local-application-runtime";
import {
  CatalogService,
  type CatalogCommandContext,
} from "@/modules/catalog/application/catalog-service";
import { createCatalogCommandRepository } from "@/modules/catalog/infrastructure/database/catalog-repository";

export interface CatalogueActionState {
  readonly message?: string;
  readonly status: "error" | "idle" | "success";
}

export const initialCatalogueActionState: CatalogueActionState = { status: "idle" };

export async function createBrandAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Brand created.", (service, context) =>
    service.createBrand(context, {
      country: optionalFormValue(formData, "country"),
      name: requiredFormValue(formData, "name"),
    }),
  );
}

export async function updateBrandAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Brand updated.", (service, context) =>
    service.updateBrand(context, {
      country: optionalFormValue(formData, "country"),
      id: requiredFormValue(formData, "id"),
      name: requiredFormValue(formData, "name"),
    }),
  );
}

export async function createCategoryAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Category created.", (service, context) =>
    service.createCategory(context, {
      description: optionalFormValue(formData, "description"),
      name: requiredFormValue(formData, "name"),
    }),
  );
}

export async function updateCategoryAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Category updated.", (service, context) =>
    service.updateCategory(context, {
      description: optionalFormValue(formData, "description"),
      id: requiredFormValue(formData, "id"),
      name: requiredFormValue(formData, "name"),
    }),
  );
}

export async function createFragranceAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Fragrance created.", (service, context) =>
    service.createFragrance(context, {
      brandId: requiredFormValue(formData, "brandId"),
      categoryIds: formData.getAll("categoryIds").filter(isNonEmptyString),
      concentration: optionalFormValue(formData, "concentration"),
      description: optionalFormValue(formData, "description"),
      genderTarget: optionalFormValue(formData, "genderTarget"),
      name: requiredFormValue(formData, "name"),
      scentFamily: optionalFormValue(formData, "scentFamily"),
      segment: requiredFormValue(formData, "segment"),
    }),
  );
}

export async function updateFragranceAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Fragrance updated.", (service, context) =>
    service.updateFragrance(context, {
      brandId: requiredFormValue(formData, "brandId"),
      categoryIds: formData.getAll("categoryIds").filter(isNonEmptyString),
      concentration: optionalFormValue(formData, "concentration"),
      description: optionalFormValue(formData, "description"),
      genderTarget: optionalFormValue(formData, "genderTarget"),
      id: requiredFormValue(formData, "id"),
      name: requiredFormValue(formData, "name"),
      scentFamily: optionalFormValue(formData, "scentFamily"),
      segment: requiredFormValue(formData, "segment"),
    }),
  );
}

export async function createVariantAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Variant created.", (service, context) =>
    service.createVariant(context, {
      condition: requiredFormValue(formData, "condition"),
      fragranceId: optionalFormValue(formData, "fragranceId"),
      packagingType: optionalFormValue(formData, "packagingType"),
      sku: requiredFormValue(formData, "sku"),
      variantType: requiredFormValue(formData, "variantType"),
      volumeMl: optionalFormValue(formData, "volumeMl"),
    }),
  );
}

export async function updateVariantAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "Variant updated.", (service, context) =>
    service.updateVariant(context, {
      condition: requiredFormValue(formData, "condition"),
      fragranceId: optionalFormValue(formData, "fragranceId"),
      id: requiredFormValue(formData, "id"),
      packagingType: optionalFormValue(formData, "packagingType"),
      sku: requiredFormValue(formData, "sku"),
      variantType: requiredFormValue(formData, "variantType"),
      volumeMl: optionalFormValue(formData, "volumeMl"),
    }),
  );
}

export async function createPriceAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(formData, "MMK price added to immutable history.", (service, context) =>
    service.createPrice(context, requiredFormValue(formData, "variantId"), {
      amount: requiredFormValue(formData, "amount"),
      validFrom: optionalFormValue(formData, "validFrom"),
      validTo: optionalFormValue(formData, "validTo"),
    }),
  );
}

export async function archiveCatalogueRecordAction(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  return runCatalogueAction(
    formData,
    "Record archived. Historical records remain retained.",
    (service, context) =>
      service.archiveRecord(context, {
        entityType: requiredFormValue(formData, "entityType"),
        id: requiredFormValue(formData, "id"),
      }),
  );
}

async function runCatalogueAction(
  _formData: FormData,
  successMessage: string,
  operation: (service: CatalogService, context: CatalogCommandContext) => Promise<unknown>,
): Promise<CatalogueActionState> {
  try {
    const actor = await requireAuthenticatedActor();
    const access = await resolveLocalApplicationAccessContext({ actorId: actor.userId });
    const context = { ...access, requestId: crypto.randomUUID() };
    const service = new CatalogService(
      createCatalogCommandRepository(createLocalCatalogTransactionRunner(context)),
    );
    await operation(service, context);
    revalidatePath("/app/catalogue");
    return { message: successMessage, status: "success" };
  } catch (error) {
    return { message: actionErrorMessage(error), status: "error" };
  }
}

function requiredFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function optionalFormValue(formData: FormData, key: string): string | undefined {
  const value = requiredFormValue(formData, key).trim();
  return value.length > 0 ? value : undefined;
}

function isNonEmptyString(value: FormDataEntryValue): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function actionErrorMessage(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? "Review the highlighted catalogue details and try again.";
  }

  if (error instanceof AuthorizationError) {
    return "You do not have permission to perform this catalogue action.";
  }

  if (error instanceof LocalApplicationRuntimeError) {
    return error.code === "database_connection_unavailable"
      ? "The isolated local catalogue database is not available. Complete local setup and try again."
      : "The catalogue change could not be saved safely. No partial change was kept.";
  }

  return "The catalogue change could not be completed. No partial change was kept.";
}
