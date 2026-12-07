import { randomUUID } from "node:crypto";

import { Client, Pool, type PoolClient } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const databaseUrl = process.env.TEST_DATABASE_URL;
const adminPool = new Pool({ connectionString: databaseUrl });
type QueryableClient = Pick<PoolClient, "query">;
const describeDatabase = databaseUrl ? describe : describe.skip;

const ids = {
  inactiveUser: "00000000-0000-4000-8000-000000000003",
  organizationA: "10000000-0000-4000-8000-000000000001",
  organizationB: "10000000-0000-4000-8000-000000000002",
  ownerRoleA: "20000000-0000-4000-8000-000000000001",
  userA: "00000000-0000-4000-8000-000000000001",
  userB: "00000000-0000-4000-8000-000000000002",
} as const;

describeDatabase("access foundation database migration", () => {
  beforeEach(async () => {
    await adminPool.query(`
      TRUNCATE TABLE
        app.audit_logs,
        app.idempotency_keys,
        app.user_permission_overrides,
        app.user_roles,
        app.role_permissions,
        app.permissions,
        app.roles,
        app.organization_memberships,
        app.organizations,
        app.profiles
      CASCADE;
      TRUNCATE TABLE auth.users CASCADE;
    `);

    await seedAccessFixture();
  });

  afterAll(async () => {
    await adminPool.end();
  });

  it("enforces RLS tenant isolation for authenticated reads", async () => {
    const organizationIds = await asAuthenticated(ids.userA, async (client) => {
      const result = await client.query<{ id: string }>(
        "SELECT id FROM app.organizations ORDER BY id",
      );

      return result.rows.map((row) => row.id);
    });

    expect(organizationIds).toEqual([ids.organizationA]);

    await expect(
      asAuthenticated(ids.userA, (client) =>
        client.query("UPDATE app.organizations SET name = 'forbidden' WHERE id = $1", [
          ids.organizationB,
        ]),
      ),
    ).rejects.toThrow(/permission denied/i);
  });

  it("denies unauthenticated, revoked, expired, and inactive-profile access", async () => {
    await expect(
      asRole("anon", (client) => client.query("SELECT * FROM app.organizations")),
    ).rejects.toThrow(/permission denied/i);

    const organizations = await asAuthenticated(ids.inactiveUser, async (client) => {
      const result = await client.query<{ id: string }>("SELECT id FROM app.organizations");

      return result.rows;
    });

    expect(organizations).toEqual([]);

    await adminPool.query(
      "UPDATE app.organization_memberships SET expires_at = now() - interval '1 second' WHERE organization_id = $1 AND user_id = $2",
      [ids.organizationB, ids.userB],
    );
    await expect(
      asAuthenticated(ids.userB, (client) => client.query("SELECT * FROM app.organizations")),
    ).resolves.toMatchObject({ rows: [] });

    await adminPool.query(
      "UPDATE app.organization_memberships SET expires_at = NULL WHERE organization_id = $1 AND user_id = $2",
      [ids.organizationB, ids.userB],
    );
    await adminPool.query("UPDATE app.profiles SET is_active = false WHERE user_id = $1", [
      ids.userB,
    ]);
    await expect(
      asAuthenticated(ids.userB, (client) => client.query("SELECT * FROM app.organizations")),
    ).resolves.toMatchObject({ rows: [] });
  });

  it("does not grant authenticated clients access to authorization administration", async () => {
    await expect(
      asAuthenticated(ids.userA, (client) => client.query("SELECT * FROM app.roles")),
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asAuthenticated(ids.userA, (client) =>
        client.query(
          `INSERT INTO app.organization_memberships (organization_id, user_id, status)
           VALUES ($1, $2, 'active')`,
          [ids.organizationB, ids.userA],
        ),
      ),
    ).rejects.toThrow(/permission denied/i);
  });

  it("rejects cross-tenant role assignments through composite foreign keys", async () => {
    await expect(
      adminPool.query(
        `INSERT INTO app.user_roles (organization_id, user_id, role_id, assigned_by)
         VALUES ($1, $2, $3, $4)`,
        [ids.organizationA, ids.userB, ids.ownerRoleA, ids.userA],
      ),
    ).rejects.toThrow(/foreign key/i);
  });

  it("protects the last active Owner while permitting removal after an independent Owner exists", async () => {
    const initialAssignment = await adminPool.query<{ id: string }>(
      "SELECT id FROM app.user_roles WHERE organization_id = $1 AND user_id = $2",
      [ids.organizationA, ids.userA],
    );
    const ownerAssignmentId = initialAssignment.rows[0]?.id;

    expect(ownerAssignmentId).toBeDefined();
    await expect(
      adminPool.query("UPDATE app.user_roles SET revoked_at = now() WHERE id = $1", [
        ownerAssignmentId,
      ]),
    ).rejects.toThrow(/last active Owner/i);

    await adminPool.query(
      `INSERT INTO app.organization_memberships (organization_id, user_id, status)
       VALUES ($1, $2, 'active')`,
      [ids.organizationA, ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.user_roles (organization_id, user_id, role_id, assigned_by)
       VALUES ($1, $2, $3, $4)`,
      [ids.organizationA, ids.userB, ids.ownerRoleA, ids.userA],
    );

    await expect(
      adminPool.query("UPDATE app.user_roles SET revoked_at = now() WHERE id = $1", [
        ownerAssignmentId,
      ]),
    ).resolves.toBeDefined();
  });

  it("protects the last active Owner against membership revocation and profile deactivation", async () => {
    await expect(
      adminPool.query(
        "UPDATE app.organization_memberships SET status = 'revoked', revoked_at = now() WHERE organization_id = $1 AND user_id = $2",
        [ids.organizationA, ids.userA],
      ),
    ).rejects.toThrow(/last active Owner membership/i);
    await expect(
      adminPool.query("UPDATE app.profiles SET is_active = false WHERE user_id = $1", [ids.userA]),
    ).rejects.toThrow(/last active Owner profile/i);

    await adminPool.query(
      `INSERT INTO app.organization_memberships (organization_id, user_id, status)
       VALUES ($1, $2, 'active')`,
      [ids.organizationA, ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.user_roles (organization_id, user_id, role_id, assigned_by)
       VALUES ($1, $2, $3, $4)`,
      [ids.organizationA, ids.userB, ids.ownerRoleA, ids.userA],
    );

    await expect(
      adminPool.query("UPDATE app.profiles SET is_active = false WHERE user_id = $1", [ids.userA]),
    ).resolves.toBeDefined();
    await expect(
      adminPool.query(
        "UPDATE app.organization_memberships SET status = 'revoked', revoked_at = now() WHERE organization_id = $1 AND user_id = $2",
        [ids.organizationA, ids.userA],
      ),
    ).resolves.toBeDefined();
  });

  it("serializes concurrent attempts to remove the final Owner", async () => {
    await adminPool.query(
      `INSERT INTO app.organization_memberships (organization_id, user_id, status)
       VALUES ($1, $2, 'active')`,
      [ids.organizationA, ids.userB],
    );
    await adminPool.query(
      `INSERT INTO app.user_roles (organization_id, user_id, role_id, assigned_by)
       VALUES ($1, $2, $3, $4)`,
      [ids.organizationA, ids.userB, ids.ownerRoleA, ids.userA],
    );
    const assignments = await adminPool.query<{ id: string }>(
      "SELECT id FROM app.user_roles WHERE organization_id = $1 ORDER BY user_id",
      [ids.organizationA],
    );
    const firstAssignmentId = assignments.rows[0]?.id;
    const secondAssignmentId = assignments.rows[1]?.id;

    expect(firstAssignmentId).toBeDefined();
    expect(secondAssignmentId).toBeDefined();

    const firstClient = await adminPool.connect();
    const secondClient = await adminPool.connect();
    let firstTransactionOpen = false;

    try {
      await firstClient.query("BEGIN");
      firstTransactionOpen = true;
      await firstClient.query("UPDATE app.user_roles SET revoked_at = now() WHERE id = $1", [
        firstAssignmentId,
      ]);
      const secondAttempt = secondClient.query(
        "UPDATE app.user_roles SET revoked_at = now() WHERE id = $1",
        [secondAssignmentId],
      );

      await firstClient.query("COMMIT");
      firstTransactionOpen = false;
      await expect(secondAttempt).rejects.toThrow(/last active Owner/i);
    } finally {
      if (firstTransactionOpen) {
        await firstClient.query("ROLLBACK");
      }
      firstClient.release();
      secondClient.release();
    }
  });

  it("keeps audit history immutable and rolls back partial transaction work", async () => {
    const auditId = randomUUID();

    await adminPool.query(
      `INSERT INTO app.audit_logs (
        id, organization_id, actor_user_id, action_key, entity_type, outcome, request_id
      ) VALUES ($1, $2, $3, 'access.test', 'test', 'allowed', $4)`,
      [auditId, ids.organizationA, ids.userA, randomUUID()],
    );

    await expect(
      adminPool.query("UPDATE app.audit_logs SET action_key = 'tampered' WHERE id = $1", [auditId]),
    ).rejects.toThrow(/append-only/i);

    const client = await adminPool.connect();
    const rolledBackAuditId = randomUUID();

    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO app.audit_logs (
          id, organization_id, actor_user_id, action_key, entity_type, outcome, request_id
        ) VALUES ($1, $2, $3, 'access.rollback', 'test', 'allowed', $4)`,
        [rolledBackAuditId, ids.organizationA, ids.userA, randomUUID()],
      );
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }

    const result = await adminPool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM app.audit_logs WHERE id = $1",
      [rolledBackAuditId],
    );
    expect(result.rows[0]?.count).toBe("0");
  });
});

async function seedAccessFixture(): Promise<void> {
  await adminPool.query("INSERT INTO auth.users (id) VALUES ($1), ($2), ($3)", [
    ids.userA,
    ids.userB,
    ids.inactiveUser,
  ]);
  await adminPool.query(
    `INSERT INTO app.profiles (user_id, display_name, is_active)
     VALUES ($1, 'User A', true), ($2, 'User B', true), ($3, 'Inactive User', true)`,
    [ids.userA, ids.userB, ids.inactiveUser],
  );
  await adminPool.query(
    `INSERT INTO app.organizations (id, name, slug)
     VALUES ($1, 'Organization A', 'organization-a'), ($2, 'Organization B', 'organization-b')`,
    [ids.organizationA, ids.organizationB],
  );
  await adminPool.query(
    `INSERT INTO app.organization_memberships (organization_id, user_id, status, revoked_at)
     VALUES
       ($1, $2, 'active', NULL),
       ($3, $4, 'active', NULL),
       ($3, $5, 'revoked', now())`,
    [ids.organizationA, ids.userA, ids.organizationB, ids.userB, ids.inactiveUser],
  );
  await adminPool.query(
    `INSERT INTO app.roles (id, organization_id, key, name, is_system)
     VALUES ($1, $2, 'owner', 'Owner', true)`,
    [ids.ownerRoleA, ids.organizationA],
  );
  await adminPool.query(
    `INSERT INTO app.user_roles (organization_id, user_id, role_id, assigned_by)
     VALUES ($1, $2, $3, $2)`,
    [ids.organizationA, ids.userA, ids.ownerRoleA],
  );
}

async function asAuthenticated<T>(
  userId: string,
  operation: (client: QueryableClient) => Promise<T>,
): Promise<T> {
  return asRole("authenticated", async (client) => {
    await client.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId]);

    return operation(client);
  });
}

async function asRole<T>(
  role: "anon" | "authenticated",
  operation: (client: QueryableClient) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL ROLE ${role}`);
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
