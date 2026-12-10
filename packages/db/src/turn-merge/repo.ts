import type { CommitVerdictKind } from "@repo/contracts";
import { StoredVerdictKindSchema } from "@repo/contracts";
import { withJobFence, type JobFenceRef } from "../lib/job-fence";
import { prisma } from "../lib/prisma";
import { MergeIntentSchema, type MergeIntent, type MergedCommit, type VerifiedMergeRecord } from "./types";

export async function recordMergeIntent(fence: JobFenceRef, intent: MergeIntent): Promise<void> {
  await withJobFence(fence, (tx) => tx.turnRecord.update({ where: { jobId: fence.jobId }, data: { mergeIntent: intent } }));
}

export async function markTurnMerged(fence: JobFenceRef, merged: MergedCommit): Promise<void> {
  await withJobFence(fence, (tx) =>
    tx.turnRecord.update({
      where: { jobId: fence.jobId },
      data: {
        mergeSha: merged.mergeSha,
        mergedAt: merged.mergedAt,
        mergeIntent: { set: null },
        ...(merged.verifiedTreeHash ? { verifiedTreeHash: merged.verifiedTreeHash } : {}),
        ...(merged.verifiedIdentity ? { verifiedIdentity: merged.verifiedIdentity } : {}),
      },
    }),
  );
}

export async function clearMergeIntent(fence: JobFenceRef): Promise<void> {
  await withJobFence(fence, (tx) => tx.turnRecord.update({ where: { jobId: fence.jobId }, data: { mergeIntent: { set: null } } }));
}

export function parseMergeIntent(value: unknown): MergeIntent | null {
  const parsed = MergeIntentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function lastVerifiedMerge(projectId: string): Promise<VerifiedMergeRecord | null> {
  const row = await prisma.turnRecord.findFirst({
    where: { projectId, verdict: "verified", mergeSha: { not: null } },
    orderBy: { mergedAt: "desc" },
    select: { mergeSha: true, verifiedIdentity: true },
  });
  return row?.mergeSha ? { mergeSha: row.mergeSha, verifiedIdentity: row.verifiedIdentity } : null;
}

export async function verifiedMergeRecord(projectId: string, mergeSha: string): Promise<VerifiedMergeRecord | null> {
  const row = await prisma.turnRecord.findFirst({ where: { projectId, verdict: "verified", mergeSha }, select: { verifiedIdentity: true } });
  return row ? { mergeSha, verifiedIdentity: row.verifiedIdentity } : null;
}

export async function verdictForMergeSha(projectId: string, sha: string): Promise<CommitVerdictKind> {
  const row = await prisma.turnRecord.findFirst({ where: { projectId, mergeSha: sha }, select: { verdict: true } });
  if (!row) return "unknown";
  const parsed = StoredVerdictKindSchema.safeParse(row.verdict);
  return parsed.success ? parsed.data : "unknown";
}

export async function verdictsForCandidateShas(projectId: string, shas: readonly string[]): Promise<readonly CommitVerdictKind[]> {
  if (shas.length === 0) return [];
  const rows = await prisma.turnRecord.findMany({ where: { projectId, commitSha: { in: [...shas] } }, select: { verdict: true } });
  return rows.map((row) => {
    const parsed = StoredVerdictKindSchema.safeParse(row.verdict);
    return parsed.success ? parsed.data : "unknown";
  });
}
