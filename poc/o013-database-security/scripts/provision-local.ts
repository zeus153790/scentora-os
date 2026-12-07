import { Client } from "pg";
import { readPocEnvironment } from "../src/config.js";

const environment = readPocEnvironment();
if (environment.POC_ALLOW_DATABASE_MUTATION !== "true") {
  throw new Error("Refusing local provisioning without POC_ALLOW_DATABASE_MUTATION=true.");
}

const connection = environment.POC_ADMIN_DATABASE_URL;
if (!connection) throw new Error("POC_ADMIN_DATABASE_URL is required.");

const target = new URL(connection);
if (!["localhost", "127.0.0.1", "::1"].includes(target.hostname) || target.pathname !== "/scentora_o013_poc") {
  throw new Error("Local provisioning only permits a local database named scentora_o013_poc.");
}

target.pathname = "/postgres";
const client = new Client({ connectionString: target.toString() });
await client.connect();
try {
  const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = 'scentora_o013_poc'");
  if (existing.rowCount === 0) {
    await client.query("CREATE DATABASE scentora_o013_poc");
    console.log("Created local isolated database scentora_o013_poc.");
  } else {
    console.log("Local isolated database scentora_o013_poc already exists.");
  }
} finally {
  await client.end();
}
