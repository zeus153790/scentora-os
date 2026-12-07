"use server";

import { timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseApplicationBootstrapEnvironment } from "@/lib/env/local-application";
import { requireAuthenticatedActor } from "@/modules/access/server/require-actor";
import {
  LocalApplicationRuntimeError,
  bootstrapLocalInitialOwner,
  readLocalApplicationBootstrapState,
} from "@/modules/access/infrastructure/database/local-application-runtime";

const initialOwnerSetupSchema = z.object({
  bootstrapToken: z.string().min(1),
  organizationName: z.string().trim().min(1).max(160),
  organizationSlug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(64),
  ownerDisplayName: z.string().trim().min(1).max(160),
});

export interface InitialOwnerSetupState {
  readonly message?: string;
  readonly status: "error" | "idle" | "success";
}

export const initialOwnerSetupState: InitialOwnerSetupState = { status: "idle" };

export async function setupInitialOwnerAction(
  _previous: InitialOwnerSetupState,
  formData: FormData,
): Promise<InitialOwnerSetupState> {
  try {
    const values = initialOwnerSetupSchema.parse({
      bootstrapToken: formData.get("bootstrapToken"),
      organizationName: formData.get("organizationName"),
      organizationSlug: formData.get("organizationSlug"),
      ownerDisplayName: formData.get("ownerDisplayName"),
    });
    const environment = parseApplicationBootstrapEnvironment(process.env);

    if (!tokensMatch(values.bootstrapToken, environment.SCENTORA_OWNER_BOOTSTRAP_TOKEN)) {
      return { message: "The local setup code is not valid.", status: "error" };
    }

    const actor = await requireAuthenticatedActor();
    const state = await readLocalApplicationBootstrapState(actor.userId);

    if (state.hasOrganization) {
      return {
        message: "Initial Owner setup is no longer available for this database.",
        status: "error",
      };
    }

    await bootstrapLocalInitialOwner({
      actorId: actor.userId,
      organizationName: values.organizationName,
      organizationSlug: values.organizationSlug,
      ownerDisplayName: values.ownerDisplayName,
      requestId: crypto.randomUUID(),
    });
    revalidatePath("/app");
    revalidatePath("/app/catalogue");
    revalidatePath("/setup");
    return {
      message: "Initial Owner setup completed. Open the catalogue to begin.",
      status: "success",
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        message: error.issues[0]?.message ?? "Review the setup details and try again.",
        status: "error",
      };
    }
    if (error instanceof LocalApplicationRuntimeError) {
      return {
        message:
          "The isolated local application database is not available. Complete local setup before creating the initial Owner.",
        status: "error",
      };
    }
    return { message: "Initial Owner setup could not be completed safely.", status: "error" };
  }
}

function tokensMatch(candidate: string, expected: string): boolean {
  const candidateBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);

  return (
    candidateBuffer.length === expectedBuffer.length &&
    timingSafeEqual(candidateBuffer, expectedBuffer)
  );
}
