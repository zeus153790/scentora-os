import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const pocRoot = join(testDirectory, "..");
const freshMigration = readFileSync(join(pocRoot, "migrations", "0001_o013_security_poc.sql"), "utf8");
const incrementalMigration = readFileSync(join(pocRoot, "migrations", "0003_o013_data_api_policy.sql"), "utf8");
const smokeTest = readFileSync(join(pocRoot, "src", "data-api.ts"), "utf8");

describe("Data API JWT tenant policy", () => {
  it("derives tenant access from the verified request subject's active membership, not server-only context", () => {
    expect(freshMigration).toContain(
      "USING (o013_poc.has_active_membership(organization_id))\n    $policy$;",
    );
    expect(freshMigration).not.toContain(
      "organization_id = o013_poc.current_organization_id()\n          AND o013_poc.has_active_membership(organization_id)",
    );
    expect(incrementalMigration).toContain(
      "USING (o013_poc.has_active_membership(organization_id));",
    );
  });

  it("keeps authenticated Data API access read-only and fails closed on a weakened prerequisite", () => {
    expect(incrementalMigration).toContain("GRANT SELECT ON o013_poc.tenant_records TO authenticated;");
    expect(incrementalMigration).not.toMatch(/GRANT\s+(?:ALL|INSERT|UPDATE|DELETE)\s+ON\s+o013_poc\.tenant_records\s+TO\s+authenticated/i);
    expect(incrementalMigration).toContain("relrowsecurity");
    expect(incrementalMigration).toContain("relforcerowsecurity");
    expect(incrementalMigration).toContain("has unexpected tenant_records write privileges");
  });

  it("uses the opposite tenant's record for each cross-tenant Data API read probe", () => {
    expect(smokeTest).toContain("fixtures.organizationA, fixtures.tenantRecordB");
    expect(smokeTest).toContain("fixtures.organizationB, fixtures.tenantRecordA");
  });
});
