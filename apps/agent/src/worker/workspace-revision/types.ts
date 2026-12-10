import type { VerificationIdentity } from "@repo/contracts";

export type RevisionViolation =
  | { readonly reason: "changed-during-verify"; readonly detail: string }
  | { readonly reason: "workspace-out-of-sync"; readonly detail: string };

export interface BrowserRevision {
  readonly treeHash: string;
  readonly buildIdSha256: string;
}

export interface RevisionState {
  readonly compile?: VerificationIdentity;
  readonly browser?: BrowserRevision;
  readonly violation?: RevisionViolation;
}
