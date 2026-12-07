import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { roles } from "../src/constants.js";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const pocRoot = join(testDirectory, "..");
const migration = readFileSync(join(pocRoot, "migrations", "0001_o013_security_poc.sql"), "utf8");
const incrementalMigration = readFileSync(join(pocRoot, "migrations", "0002_o013_runtime_login_role.sql"), "utf8");
const context = readFileSync(join(pocRoot, "src", "context.ts"), "utf8");

describe("two-role runtime design", () => {
  it("creates a non-inheriting app LOGIN role and a NOLOGIN runtime role", () => {
    expect(migration).toContain(
      "CREATE ROLE scentora_o013_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;",
    );
    expect(migration).toContain(
      "CREATE ROLE scentora_o013_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;",
    );
    expect(migration).not.toMatch(/scentora_o013_app[^;]*PASSWORD/i);
  });

  it("grants only SET-capable, non-inherited, non-admin runtime membership to the app role", () => {
    expect(migration).toContain(
      "GRANT scentora_o013_runtime TO scentora_o013_app\n  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;",
    );
    expect(migration).toContain("REVOKE ALL ON ALL TABLES IN SCHEMA o013_poc FROM scentora_o013_app;");
    expect(migration).toContain("REVOKE ALL ON SCHEMA o013_poc FROM scentora_o013_app;");
  });

  it("continues to assume the runtime role transaction-locally", () => {
    expect(context).toContain("SET LOCAL ROLE ${roles.runtime}");
  });

  it("provides an incremental PostgreSQL 17 role-only migration for existing 0001 databases", () => {
    expect(incrementalMigration).toContain("SELECT oid INTO o013_schema_oid FROM pg_namespace WHERE nspname = 'o013_poc';");
    expect(incrementalMigration).toContain("IF o013_schema_oid IS NULL THEN");
    expect(incrementalMigration).toContain("WHERE rolname = 'scentora_o013_runtime';");
    expect(incrementalMigration).toContain("FROM pg_auth_members WHERE member = runtime_role.oid");
    expect(incrementalMigration).toContain("WHERE membership.roleid = runtime_role.oid");
    expect(incrementalMigration).toContain("AND member_role.rolname NOT IN ('postgres', 'scentora_o013_app')");
    expect(incrementalMigration).toContain("WHERE membership.roleid = app_role.oid");
    expect(incrementalMigration).toContain("scentora_o013_app has member roles; review them before applying 0002");
    expect(incrementalMigration).toContain("membership.member = app_role.oid");
    expect(incrementalMigration).toContain("AND membership.roleid <> runtime_role.oid");
    expect(incrementalMigration).toContain("SELECT oid, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolreplication, rolbypassrls");
    expect(incrementalMigration).toContain("IF NOT app_role.rolcanlogin");
    expect(incrementalMigration).toContain("OR app_role.rolinherit");
    expect(incrementalMigration).toContain(
      "existing scentora_o013_app does not have the expected restricted LOGIN/NOINHERIT role attributes",
    );
    expect(incrementalMigration).toContain(
      "CREATE ROLE scentora_o013_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;",
    );
    expect(incrementalMigration).toContain("FROM pg_shdepend AS dependency");
    expect(incrementalMigration).toContain("pg_identify_object(dependency.classid, dependency.objid, dependency.objsubid)");
    expect(incrementalMigration).toContain("AND owned_object.schema = 'o013_poc'");
    expect(incrementalMigration).toContain("FROM pg_attribute AS attribute");
    expect(incrementalMigration).toContain("FROM pg_default_acl");
    expect(incrementalMigration).toContain("defaclrole = app_role.oid OR privilege.grantee = app_role.oid");
    expect(incrementalMigration).toContain(
      "GRANT scentora_o013_runtime TO scentora_o013_app\n  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;",
    );
    expect(incrementalMigration).toContain("REVOKE ALL ON ALL TABLES IN SCHEMA o013_poc FROM scentora_o013_app;");
    expect(incrementalMigration).toContain("REVOKE ALL ON ALL SEQUENCES IN SCHEMA o013_poc FROM scentora_o013_app;");
    expect(incrementalMigration).toContain("REVOKE ALL ON ALL ROUTINES IN SCHEMA o013_poc FROM scentora_o013_app;");
    expect(incrementalMigration).toContain("NOREPLICATION NOBYPASSRLS");
    expect(incrementalMigration).not.toMatch(/\b(CREATE TABLE|DROP TABLE|TRUNCATE|INSERT INTO|DELETE FROM)\b/i);
    expect(incrementalMigration).not.toMatch(
      /\b(?:CREATE|ALTER)\s+ROLE\s+scentora_o013_app\b[^;]*\bPASSWORD\b/i,
    );
    expect(incrementalMigration).not.toMatch(/\bALTER\s+ROLE\s+scentora_o013_app\b/i);
  });

  it("does not dereference app_role when the app login role is absent", () => {
    const preflightStart = incrementalMigration.indexOf("  IF app_role_exists THEN");
    const plpgsqlEnd = incrementalMigration.indexOf("\nEND\n$$;", preflightStart);
    const beforeExistingAppBranch = incrementalMigration.slice(0, preflightStart);
    const existingAppBranch = incrementalMigration.slice(preflightStart, plpgsqlEnd);

    expect(preflightStart).toBeGreaterThan(-1);
    expect(plpgsqlEnd).toBeGreaterThan(preflightStart);
    expect(beforeExistingAppBranch).not.toMatch(/app_role\.\w+/);
    expect(existingAppBranch).toContain("  ELSE\n    CREATE ROLE scentora_o013_app LOGIN");
    expect(existingAppBranch).not.toContain("IF app_role_exists AND");
  });
});
