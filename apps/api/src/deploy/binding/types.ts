import type { VerificationIdentity } from "@repo/contracts";

export type BindingFailure = "missing-identity" | "commit-missing" | "tree-mismatch" | "not-on-main";

export interface CommitFacts {
  readonly treeHash: string | null;
  readonly isOnMain: boolean;
}

export type VerifiedBinding =
  | { readonly ok: true; readonly identity: VerificationIdentity }
  | { readonly ok: false; readonly reason: BindingFailure; readonly message: string };

export type RuntimeKeyCheck =
  | { readonly kind: "unknown" }
  | { readonly kind: "complete" }
  | { readonly kind: "missing"; readonly keys: readonly string[] };
