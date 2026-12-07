export interface InitialOwnerSetupState {
  readonly message?: string;
  readonly status: "error" | "idle" | "success";
}

export const initialOwnerSetupState: InitialOwnerSetupState = { status: "idle" };
