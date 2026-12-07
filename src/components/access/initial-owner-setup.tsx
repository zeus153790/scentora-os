"use client";

import { useActionState } from "react";

import { initialOwnerSetupState } from "@/app/setup/action-state";
import { setupInitialOwnerAction } from "@/app/setup/actions";

export function InitialOwnerSetup() {
  const [state, action, pending] = useActionState(setupInitialOwnerAction, initialOwnerSetupState);

  return (
    <section className="initial-owner-setup">
      <span className="status-pill">Local first-run setup</span>
      <h2>Create the initial Owner workspace</h2>
      <p>
        This one-time local step creates the first organization, active Owner membership, and the
        narrowly scoped catalogue permissions. It does not create a public signup path.
      </p>
      <form action={action} className="catalogue-form">
        <label>
          <span>Your display name</span>
          <input autoComplete="name" name="ownerDisplayName" required />
        </label>
        <label>
          <span>Organization name</span>
          <input defaultValue="Scentora by ZEUS" name="organizationName" required />
        </label>
        <label>
          <span>Organization slug</span>
          <input
            defaultValue="scentora-by-zeus"
            name="organizationSlug"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
          />
        </label>
        <label>
          <span>Local setup code</span>
          <input autoComplete="off" name="bootstrapToken" required type="password" />
          <small>
            Read the value from the ignored local environment file. It is never stored in the
            database.
          </small>
        </label>
        {state.message ? (
          <p
            className={
              state.status === "success"
                ? "catalogue-feedback is-success"
                : "catalogue-feedback is-error"
            }
            role="status"
          >
            {state.message}
          </p>
        ) : null}
        <button disabled={pending} type="submit">
          {pending ? "Creating secure workspace…" : "Create initial Owner workspace"}
        </button>
      </form>
    </section>
  );
}
