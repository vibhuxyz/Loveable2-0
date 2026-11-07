import type { TurnRecord } from "../../generated/prisma/client";
import { withJobFence, type JobFenceRef } from "./job-fence";
import { prisma } from "./prisma";

export type TurnStatus = "STARTED" | "COMMITTED" | "COMPLETED";

export async function getTurnRecord(jobId: string): Promise<TurnRecord | null> {
  return prisma.turnRecord.findUnique({ where: { jobId } });
}

export async function startTurnRecord(input: { jobId: string; sessionId: string; baseSha: string | null }): Promise<TurnRecord> {
  return prisma.turnRecord.upsert({
    where: { jobId: input.jobId },
    create: { jobId: input.jobId, sessionId: input.sessionId, baseSha: input.baseSha },
    update: {},
  });
}

export async function markTurnCommitted(fence: JobFenceRef, input: { commitSha: string | null; stopReason: string; verificationPassed: boolean }): Promise<void> {
  await withJobFence(fence, (tx) =>
    tx.turnRecord.update({
      where: { jobId: fence.jobId },
      data: { status: "COMMITTED", commitSha: input.commitSha, stopReason: input.stopReason, verificationPassed: input.verificationPassed },
    }),
  );
}

export async function markTurnCompleted(fence: JobFenceRef): Promise<void> {
  await withJobFence(fence, (tx) => tx.turnRecord.update({ where: { jobId: fence.jobId }, data: { status: "COMPLETED" } }));
}
