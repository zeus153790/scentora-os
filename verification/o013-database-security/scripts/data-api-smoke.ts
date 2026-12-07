import { requireDataApiSmokeInputs } from "../src/config.js";
import { runDataApiSmoke } from "../src/data-api.js";

const inputs = requireDataApiSmokeInputs();
await runDataApiSmoke(inputs);

console.log(
  "Data API smoke test passed: verified-token A/B reads were isolated, inactive membership was denied, and cross-tenant writes lacked a grant.",
);
