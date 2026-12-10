import type { CommitVerdictKind } from "@repo/contracts";

export interface DeployFile {
  readonly file: string;
  readonly data: string;
  readonly encoding: "base64";
}

export interface DeployFacts {
  readonly headSha: string;
  readonly headVerdict: CommitVerdictKind;
  readonly lastVerifiedSha: string | null;
}

export type DeployErrorCode =
  | "NOT_VERIFIED"
  | "UNCHECKED_NEEDS_ACKNOWLEDGEMENT"
  | "NO_VERIFIED_REVISION"
  | "NO_COMMITS"
  | "DEPLOY_TOO_LARGE"
  | "DEPLOY_SOURCE_UNREADABLE"
  | "VERIFICATION_RECORD_MISMATCH"
  | "UNRESOLVED_WORKSPACE_CONFLICT";

export type DeployDecision =
  | { readonly kind: "deploy"; readonly sha: string; readonly audit?: { readonly verdict: "unchecked" | "unknown"; readonly reason: string } }
  | { readonly kind: "refuse"; readonly code: DeployErrorCode; readonly message: string; readonly lastVerifiedSha: string | null };
