import { assertFenceCurrent, getTurnRecord, markTurnCommitted, markTurnCompleted, prisma, type JobFenceRef, type TurnRecord } from "@repo/db";
import { createLogger } from "@repo/logger";
import { autoMergeSession } from "./auto-merge-session";

const log = createLogger("agent-job");
const FALLBACK_STOP_REASON = "completed";

export function isCommittedTurn(record: TurnRecord | null): record is TurnRecord {
  return record !== null && (record.status === "COMMITTED" || record.status === "COMPLETED");
}

// The turn already ran and committed before the previous worker died. Running
// it again would repeat the model calls, the replies and the charges, so the
// stored result is returned instead. Only the idempotent tail (merge, session
// status) is retried.
export async function replayCommittedTurn(input: {
  fence: JobFenceRef;
  record: TurnRecord;
  sessionId: string;
  projectId: string;
  worktreeSessionId: string;
}): Promise<string> {
  const { fence, record, sessionId, projectId, worktreeSessionId } = input;
  await assertFenceCurrent(fence);
  if (record.status === "COMMITTED" && record.verificationPassed) {
    const merge = await autoMergeSession(projectId, worktreeSessionId).catch((error: unknown) => ({
      merged: false, conflict: false, message: error instanceof Error ? error.message : String(error),
    }));
    log.info("replay merge attempt", { jobId: fence.jobId, sessionId, merged: merge.merged, conflict: merge.conflict });
  }
  await assertFenceCurrent(fence);
  await prisma.session.update({ where: { id: sessionId }, data: { status: "IDLE" } });
  await markTurnCompleted(fence);
  log.info("replayed a committed turn without re-executing or re-billing it", { jobId: fence.jobId, sessionId, status: record.status });
  return record.stopReason ?? FALLBACK_STOP_REASON;
}

const TURN_COMMIT_SUBJECT_PREFIX = "agent:";

async function gitOutput(worktreeDir: string, args: string[]): Promise<string | null> {
  const process = Bun.spawn(["git", "-C", worktreeDir, ...args], { stdout: "pipe", stderr: "ignore" });
  const output = await new Response(process.stdout).text();
  return (await process.exited) === 0 ? output.trim() : null;
}

export async function worktreeHeadSha(worktreeDir: string): Promise<string | null> {
  return gitOutput(worktreeDir, ["rev-parse", "HEAD"]);
}

// A crash between the git commit and the TurnRecord update leaves the turn
// STARTED even though its commit exists. The commit is recognisable: HEAD moved
// since the turn started and its subject is a turn commit.
export async function adoptCommitIfPresent(input: { fence: JobFenceRef; record: TurnRecord; worktreeDir: string }): Promise<TurnRecord | null> {
  const { fence, record, worktreeDir } = input;
  if (record.status !== "STARTED" || !record.baseSha) return null;
  const [head, subject] = await Promise.all([worktreeHeadSha(worktreeDir), gitOutput(worktreeDir, ["log", "-1", "--pretty=%s"])]);
  if (!head || head === record.baseSha || !subject?.startsWith(TURN_COMMIT_SUBJECT_PREFIX)) return null;
  await markTurnCommitted(fence, { commitSha: head, stopReason: FALLBACK_STOP_REASON, verificationPassed: false });
  log.info("adopted a turn commit that was not recorded before the previous worker died", { jobId: fence.jobId, sha: head });
  return getTurnRecord(fence.jobId);
}
