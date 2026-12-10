import type { VerificationIdentity } from "@repo/contracts";
import { z } from "zod";

export const MergeIntentSchema = z.object({
  candidateSha: z.string().min(1),
  expectedMainSha: z.string().min(1),
  mergeSha: z.string().min(1),
  mergeTree: z.string().min(1),
});

export type MergeIntent = z.infer<typeof MergeIntentSchema>;

export interface MergedCommit {
  readonly mergeSha: string;
  readonly mergedAt: Date;
  readonly verifiedTreeHash: string | null;
  readonly verifiedIdentity?: VerificationIdentity;
}

export interface VerifiedMergeRecord {
  readonly mergeSha: string;
  readonly verifiedIdentity: unknown;
}
