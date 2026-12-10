import type { StoredVerdictKind, VerificationIdentity } from "@repo/contracts";
import { Prisma, type TurnRecord } from "../../generated/prisma/client";
import { withJobFence, type JobFenceRef } from "./job-fence";
import { prisma } from "./prisma";

export type TurnStatus = "STARTED" | "COMMITTED" | "COMPLETED";

export interface TurnCommitFields {
  readonly commitSha: string | null;
  readonly stopReason: string;
  readonly verificationPassed: boolean;
  readonly verdict: StoredVerdictKind;
  readonly verdictReason: string | null;
  readonly verifiedTreeHash: string | null;
  readonly candidateIdentity: VerificationIdentity | null;
  readonly verifiedIdentity: VerificationIdentity | null;
}

export async function getTurnRecord(jobId: string): Promise<TurnRecord | null> {
  return prisma.turnRecord.findUnique({ where: { jobId } });
}

export async function startTurnRecord(input: { jobId: string; sessionId: string; projectId: string; baseSha: string | null }): Promise<TurnRecord> {
  return prisma.turnRecord.upsert({
    where: { jobId: input.jobId },
    create: { jobId: input.jobId, sessionId: input.sessionId, projectId: input.projectId, baseSha: input.baseSha },
    update: {},
  });
}

export async function markTurnCommitted(fence: JobFenceRef, input: TurnCommitFields): Promise<void> {
  await withJobFence(fence, (tx) =>
    tx.turnRecord.update({
      where: { jobId: fence.jobId },
      data: {
        status: "COMMITTED",
        commitSha: input.commitSha,
        stopReason: input.stopReason,
        verificationPassed: input.verificationPassed,
        verdict: input.verdict,
        verdictReason: input.verdictReason,
        verifiedTreeHash: input.verifiedTreeHash,
        candidateIdentity: input.candidateIdentity ?? Prisma.DbNull,
        verifiedIdentity: input.verifiedIdentity ?? Prisma.DbNull,
      },
    }),
  );
}

export async function markTurnCompleted(fence: JobFenceRef): Promise<void> {
  await withJobFence(fence, (tx) => tx.turnRecord.update({ where: { jobId: fence.jobId }, data: { status: "COMPLETED" } }));
}
