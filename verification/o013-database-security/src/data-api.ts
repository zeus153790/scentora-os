import { createClient } from "@supabase/supabase-js";
import { fixtures } from "./constants.js";

export interface DataApiSmokeInputs {
  url: string;
  publishableKey: string;
  userAToken: string;
  userBToken: string;
  inactiveUserToken: string;
}

function userClient(inputs: DataApiSmokeInputs, accessToken: string) {
  return createClient(inputs.url, inputs.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    db: { schema: "o013_poc" },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

async function assertCanReadOnlyOwnTenant(
  inputs: DataApiSmokeInputs,
  accessToken: string,
  expectedOrganizationId: string,
  deniedRecordId: string,
): Promise<void> {
  const client = userClient(inputs, accessToken);
  const read = await client.from("tenant_records").select("id, organization_id, label");
  if (read.error) throw new Error(`Expected permitted tenant read: ${read.error.message}`);
  if (!read.data?.length || read.data.some((row) => row.organization_id !== expectedOrganizationId)) {
    throw new Error("Data API tenant read was empty or crossed an organization boundary.");
  }

  const crossTenantRead = await client
    .from("tenant_records")
    .select("id")
    .eq("id", deniedRecordId);
  if (crossTenantRead.error || (crossTenantRead.data?.length ?? 0) !== 0) {
    throw new Error("Data API cross-tenant read was not denied by RLS.");
  }
}

export async function runDataApiSmoke(inputs: DataApiSmokeInputs): Promise<void> {
  await assertCanReadOnlyOwnTenant(inputs, inputs.userAToken, fixtures.organizationA, fixtures.tenantRecordB);
  await assertCanReadOnlyOwnTenant(inputs, inputs.userBToken, fixtures.organizationB, fixtures.tenantRecordA);

  const inactive = await userClient(inputs, inputs.inactiveUserToken).from("tenant_records").select("id");
  if (inactive.error || (inactive.data?.length ?? 0) !== 0) {
    throw new Error("Inactive application membership was not denied tenant records by the Data API.");
  }

  // Retaining the seeded value makes this safe even if a future regression
  // accidentally allows the attempted cross-tenant write.
  const attemptedCrossTenantWrite = await userClient(inputs, inputs.userAToken)
    .from("tenant_records")
    .update({ label: "B-only record" })
    .eq("id", fixtures.tenantRecordB)
    .select("id");
  if (!attemptedCrossTenantWrite.error) {
    throw new Error("Data API cross-tenant write unexpectedly received a table grant.");
  }
}
