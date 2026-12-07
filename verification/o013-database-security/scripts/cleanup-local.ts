import { Client } from "pg";
import { readPocEnvironment } from "../src/config.js";

const environment = readPocEnvironment();
if (environment.POC_ALLOW_DATABASE_MUTATION !== "true" || process.env.POC_ALLOW_DESTRUCTIVE_CLEANUP !== "true") {
  throw new Error("Refusing cleanup: set POC_ALLOW_DATABASE_MUTATION=true and POC_ALLOW_DESTRUCTIVE_CLEANUP=true.");
}
if (!environment.POC_ADMIN_DATABASE_URL) throw new Error("POC_ADMIN_DATABASE_URL is required.");

const target = new URL(environment.POC_ADMIN_DATABASE_URL);
if (!["localhost", "127.0.0.1", "::1"].includes(target.hostname) || target.pathname !== "/scentora_o013_poc") {
  throw new Error("Cleanup only permits the local scentora_o013_poc database.");
}

target.pathname = "/postgres";
const client = new Client({ connectionString: target.toString() });
await client.connect();
try {
  await client.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'scentora_o013_poc' AND pid <> pg_backend_pid()");
  await client.query("DROP DATABASE IF EXISTS scentora_o013_poc");
  await client.query("DROP ROLE IF EXISTS scentora_o013_untrusted");
  await client.query("DROP ROLE IF EXISTS scentora_o013_runtime");
  await client.query("DROP ROLE IF EXISTS scentora_o013_app");
  console.log("Dropped the local isolated database scentora_o013_poc and its three PoC roles.");
} finally {
  await client.end();
}
