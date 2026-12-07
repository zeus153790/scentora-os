import { resetPocSchema } from "../src/migrations.js";

await resetPocSchema();
console.log("Reset and reapplied the O-013 isolated PoC schema.");
