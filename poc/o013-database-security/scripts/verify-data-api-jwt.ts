import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SupabaseAuthVerifier } from "../src/auth.js";
import {
  requireS15PreviewFixtureInputs,
  requireSyntheticAuthFixtureInputs,
} from "../src/config.js";
import { runDataApiSmoke } from "../src/data-api.js";
import { createRuntimePool } from "../src/pool.js";
import { createVercelCliProtectedFetch, runS15PreviewLifecycle } from "../src/s15-preview.js";
import {
  bindSyntheticMemberships,
  cleanupSyntheticFixtures,
  recordSyntheticFixtureIdentity,
  runWithSyntheticFixtureCleanup,
  verifySyntheticFixtureCleanup,
  type SyntheticFixtureIdentity,
  type SyntheticUser,
} from "../src/synthetic-fixtures.js";

const inputs = requireSyntheticAuthFixtureInputs();
const s15Inputs =
  process.env.POC_RUN_S15_WITH_AUTH_FIXTURES === "true"
    ? requireS15PreviewFixtureInputs()
    : undefined;
const authClient = createClient(inputs.url, inputs.publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const verifier = new SupabaseAuthVerifier(inputs.url, inputs.publishableKey);
const createdFixtureIdentities: SyntheticFixtureIdentity[] = [];

const fixtureDependencies = {
  // The isolated administrator path has bounded retries because a temporary
  // connection termination must not strand synthetic users. TLS validation and
  // all target guards remain in createRuntimePool/requireAdminDatabaseUrl.
  createPool: () =>
    createRuntimePool(inputs.adminDatabaseUrl, 1, {
      applicationName: "scentora-o013-auth-fixtures",
      connectionTimeoutMillis: 10_000,
    }),
};

async function createSyntheticUser(label: string): Promise<SyntheticUser> {
  // Supabase Auth rejects bcrypt inputs longer than 72 characters.
  const password = `${randomUUID()}Aa1!`;
  // example.com is an RFC-reserved domain accepted by hosted Auth validators.
  // Email confirmation is temporarily disabled only for the isolated, zero-user
  // PoC run, so this does not attempt to deliver mail externally.
  const email = `o013-${label}-${randomUUID()}@example.com`;
  const result = await authClient.auth.signUp({ email, password });

  if (result.error || !result.data.user) {
    const classification = result.error
      ? `${result.error.name}:${result.error.status ?? "unknown-status"}`
      : "no-user-returned";
    const safeDetail = result.error?.message
      .replaceAll(email, "[synthetic-email]")
      .replace(/(?:sb_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9._-]+)/g, "[redacted]")
      .slice(0, 160);
    throw new Error(
      `Could not create the synthetic ${label} Auth user (${classification}${safeDetail ? `: ${safeDetail}` : ""}).`,
    );
  }
  const identity = recordSyntheticFixtureIdentity(createdFixtureIdentities, result.data.user.id);
  if (!result.data.session?.access_token) {
    throw new Error(
      "Synthetic Auth signup did not return an access token. Disable email confirmation for the isolated PoC or provide verified synthetic access tokens locally.",
    );
  }

  const verified = await verifier.verifyAccessToken(result.data.session.access_token);
  if (verified.userId !== result.data.user.id) {
    throw new Error(
      "Supabase Auth verification returned a different subject for a synthetic user.",
    );
  }
  return { userId: identity.userId, accessToken: result.data.session.access_token };
}

async function assertEmailSignupReturnsSessions(): Promise<void> {
  const response = await fetch(new URL("/auth/v1/settings", inputs.url), {
    headers: { apikey: inputs.publishableKey },
  });
  if (!response.ok) {
    throw new Error(
      "Could not confirm isolated Supabase Auth settings before synthetic-user creation.",
    );
  }
  const settings = (await response.json()) as {
    disable_signup?: unknown;
    mailer_autoconfirm?: unknown;
  };
  if (settings.disable_signup === true || settings.mailer_autoconfirm !== true) {
    throw new Error(
      "Synthetic email/password fixture creation requires signups enabled and email confirmation disabled on the isolated PoC, or pre-issued verified synthetic access tokens supplied locally.",
    );
  }
}

await runWithSyntheticFixtureCleanup(createdFixtureIdentities, async () => {
  await assertEmailSignupReturnsSessions();
  const userA = await createSyntheticUser("active-a");
  const userB = await createSyntheticUser("active-b");
  const inactiveUser = await createSyntheticUser("inactive");

  await bindSyntheticMemberships({ userA, userB, inactiveUser }, fixtureDependencies);
  await runDataApiSmoke({
    url: inputs.url,
    publishableKey: inputs.publishableKey,
    userAToken: userA.accessToken,
    userBToken: userB.accessToken,
    inactiveUserToken: inactiveUser.accessToken,
  });

  if (s15Inputs) {
    const previewFetch = s15Inputs.useVercelCliBypass
      ? createVercelCliProtectedFetch()
      : undefined;
    const initialResult = await runS15PreviewLifecycle({
      ...s15Inputs,
      userAToken: userA.accessToken,
      userBToken: userB.accessToken,
      inactiveUserToken: inactiveUser.accessToken,
    }, previewFetch);
    console.log(`S15_INITIAL_PREVIEW_DEPLOYMENT_ID=${initialResult.deploymentId}`);
    console.log(
      `S-15 initial Preview lifecycle verification passed across ${initialResult.requestCount} probe requests.`,
    );

    if (s15Inputs.replacementPreviewUrl) {
      const replacementResult = await runS15PreviewLifecycle({
        ...s15Inputs,
        previewUrl: s15Inputs.replacementPreviewUrl,
        priorDeploymentId: initialResult.deploymentId,
        userAToken: userA.accessToken,
        userBToken: userB.accessToken,
        inactiveUserToken: inactiveUser.accessToken,
      }, previewFetch);
      console.log(`S15_REPLACEMENT_PREVIEW_DEPLOYMENT_ID=${replacementResult.deploymentId}`);
      console.log(
        `S-15 replacement Preview lifecycle verification passed across ${replacementResult.requestCount} probe requests.`,
      );
    }
  }

  console.log(
    "Data API/JWT verification passed with three ephemeral synthetic Auth sessions; access tokens were not written to disk or output.",
  );
}, async () => {
  await cleanupSyntheticFixtures(createdFixtureIdentities, fixtureDependencies);
  await verifySyntheticFixtureCleanup(createdFixtureIdentities, fixtureDependencies);
});
