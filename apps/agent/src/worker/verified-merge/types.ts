import type { TurnVerdict, VerificationIdentity } from "@repo/contracts";
import type { MergeIntent, MergedCommit } from "@repo/db";

export interface ReverifyResult {
  readonly verdict: TurnVerdict;
  readonly tree: string;
  readonly identity?: VerificationIdentity;
}

export interface MergeDeps {
  readonly withMergeLock: <T>(task: () => Promise<T>) => Promise<T>;
  readonly reverify: (mergeSha: string) => Promise<ReverifyResult>;
  readonly recordIntent: (intent: MergeIntent) => Promise<void>;
  readonly recordMerged: (merged: MergedCommit) => Promise<void>;
  readonly clearIntent: () => Promise<void>;
  readonly now: () => Date;
}

export interface MergeRequest {
  readonly repoDir: string;
  readonly candidateSha: string;
  readonly verifiedTreeHash: string;
  readonly message: string;
}

export type MergeOutcome =
  | { readonly kind: "merged"; readonly mergeSha: string; readonly reverified: boolean; readonly verdict: TurnVerdict | undefined }
  | { readonly kind: "conflict"; readonly paths: readonly string[] }
  | { readonly kind: "blocked"; readonly verdict: TurnVerdict }
  | { readonly kind: "failed"; readonly message: string };
