export interface CatalogueActionState {
  readonly message?: string;
  readonly status: "error" | "idle" | "success";
}

export const initialCatalogueActionState: CatalogueActionState = { status: "idle" };
