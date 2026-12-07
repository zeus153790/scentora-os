import { applyPocMigration } from "../src/migrations.js";

await applyPocMigration();
console.log("Applied O-013 isolated PoC migration.");
