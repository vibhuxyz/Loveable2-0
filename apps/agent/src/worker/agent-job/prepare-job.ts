import { withoutSupersededRows } from "@repo/contracts";
import { getTurnRecord, assertFenceCurrent, prisma, StaleLeaseError, startTurnRecord, type Job, type JobFenceRef } from "@repo/db";
import { worktreeSessionIdOf, sessionWorktreePath } from "@repo/workspace";
import { createPersist } from "../persist";
import { adoptCommitIfPresent, isCommittedTurn, replayCommittedTurn, worktreeHeadSha } from "../replay-turn";
import { STALE_LEASE_STOP_REASON, type AgentJobResult } from "../types";
import type { JobContext } from "./types";

export type PreparedJob =
  | { readonly kind: "done"; readonly result: AgentJobResult }
  | { readonly kind: "ready"; readonly context: JobContext };

function resultFor(job: Job, stopReason: string): AgentJobResult {
  return { jobId: job.id, sessionId: job.sessionId, stopReason };
}

export async function prepareJob(job: Job): Promise<PreparedJob> {
  const session = await prisma.session.findUnique({
    where: { id: job.sessionId },
    include: { project: { select: { userId: true } } },
  });
  if (!session) return { kind: "done", result: resultFor(job, "fatalError") };
  const userId = session.project.userId;
  const fence: JobFenceRef = { jobId: job.id, fencingToken: job.fencingToken };

  const worktreeSessionId = worktreeSessionIdOf(session);
  const worktreeDir = sessionWorktreePath(job.projectId, worktreeSessionId);
  const storedRows = await prisma.message.findMany({ where: { sessionId: session.id }, orderBy: { seq: "asc" } });
  const priorRows = withoutSupersededRows(storedRows);
  const seqStart = (storedRows.at(-1)?.seq ?? -1) + 1;
  const persist = createPersist(session.id, seqStart, fence);
  const storedTurn = await getTurnRecord(job.id);
  const previousTurn = storedTurn ? ((await adoptCommitIfPresent({ fence, record: storedTurn, worktreeDir })) ?? storedTurn) : null;
  if (isCommittedTurn(previousTurn)) {
    const replayedStopReason = await replayCommittedTurn({
      fence, record: previousTurn, sessionId: session.id, projectId: job.projectId, worktreeSessionId, worktreeDir, persist,
    }).catch((error: unknown) => (error instanceof StaleLeaseError ? STALE_LEASE_STOP_REASON : Promise.reject(error)));
    return { kind: "done", result: resultFor(job, replayedStopReason) };
  }
  await assertFenceCurrent(fence);
  await startTurnRecord({ jobId: job.id, sessionId: session.id, projectId: job.projectId, baseSha: await worktreeHeadSha(worktreeDir) });
  return { kind: "ready", context: { job, session, userId, fence, worktreeSessionId, worktreeDir, priorRows, persist } };
}
