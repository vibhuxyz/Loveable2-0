export const MAIN_BRANCH = "main";
export const MAIN_REF = "refs/heads/main";

export type MergePlan =
  | { readonly kind: "clean"; readonly mainSha: string; readonly tree: string }
  | { readonly kind: "conflict"; readonly mainSha: string; readonly paths: readonly string[] }
  | { readonly kind: "failed"; readonly message: string };

export type AdvanceResult =
  | { readonly kind: "advanced" }
  | { readonly kind: "already-advanced" }
  | { readonly kind: "main-moved"; readonly actualSha: string | null }
  | { readonly kind: "failed"; readonly message: string };
