import pg from "pg";

const developmentProjectRef = "gmgvcugigtvvbtjserzq";
const databaseUrl = new URL(requiredEnvironment("DATABASE_URL"));
const certificate = Buffer.from(requiredEnvironment("DATABASE_CA_CERTIFICATE"), "base64").toString(
  "utf8",
);

if (
  !databaseUrl.hostname.endsWith(".pooler.supabase.com") ||
  databaseUrl.port !== "6543" ||
  databaseUrl.username !== `scentora_app_login.${developmentProjectRef}` ||
  databaseUrl.pathname !== "/postgres" ||
  !certificate.includes("BEGIN CERTIFICATE")
) {
  throw new Error(
    "The development runtime configuration does not meet its approved pooler and TLS constraints.",
  );
}

const pool = new pg.Pool({
  connectionString: databaseUrl.toString(),
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 10_000,
  max: 1,
  ssl: { ca: certificate, rejectUnauthorized: true },
});

try {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE scentora_app_runtime");
    await client.query("SELECT set_config('app.actor_id', $1, true)", [
      "00000000-0000-4000-8000-000000000001",
    ]);
    await client.query("SELECT set_config('app.organization_id', $1, true)", [
      "10000000-0000-4000-8000-000000000001",
    ]);
    const context = await client.query(
      "SELECT current_setting('app.actor_id', true) AS actor_id, current_setting('app.organization_id', true) AS organization_id",
    );

    if (
      context.rows[0]?.actor_id !== "00000000-0000-4000-8000-000000000001" ||
      context.rows[0]?.organization_id !== "10000000-0000-4000-8000-000000000001"
    ) {
      throw new Error("Transaction-local identity context was not installed.");
    }

    await client.query("ROLLBACK");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      client.release(true);
      throw error;
    }

    throw error;
  }

  client.release();

  const reusedClient = await pool.connect();

  try {
    const resetState = await reusedClient.query(
      "SELECT current_user AS current_user, current_setting('app.actor_id', true) AS actor_id, current_setting('app.organization_id', true) AS organization_id",
    );
    const row = resetState.rows[0];

    if (
      row?.current_user !== `scentora_app_login.${developmentProjectRef}` ||
      row.actor_id !== "" ||
      row.organization_id !== ""
    ) {
      throw new Error("A reused pool connection retained transaction identity context.");
    }
  } finally {
    reusedClient.release();
  }
} finally {
  await pool.end();
}

process.stdout.write(
  "Development runtime pooler, TLS, role switch, and transaction cleanup verified.\n",
);

function requiredEnvironment(key) {
  const value = process.env[key];

  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${key} is required in .env.development.local.`);
  }

  return value;
}
