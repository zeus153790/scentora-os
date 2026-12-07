import { requireS15PreviewInputs } from "../src/config.js";
import { createVercelCliProtectedFetch, runS15PreviewLifecycle } from "../src/s15-preview.js";

const inputs = requireS15PreviewInputs();
const result = await runS15PreviewLifecycle(
  inputs,
  inputs.useVercelCliBypass ? createVercelCliProtectedFetch() : undefined,
);

// A deployment ID is not a credential. It is intentionally emitted so a
// replacement-preview run can set POC_S15_PRIOR_DEPLOYMENT_ID and prove that
// the same synthetic sessions work after redeployment.
console.log(`S15_PREVIEW_DEPLOYMENT_ID=${result.deploymentId}`);
console.log(`S-15 preview lifecycle verification passed across ${result.requestCount} probe requests.`);
