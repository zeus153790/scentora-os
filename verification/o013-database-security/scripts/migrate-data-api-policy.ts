import { applyDataApiPolicyMigration } from "../src/migrations.js";

await applyDataApiPolicyMigration();
console.log("Applied the O-013 incremental Data API policy migration.");
