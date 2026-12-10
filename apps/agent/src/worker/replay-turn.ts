import { StoredVerdictKindSchema, type TurnVerdict } from "@repo/contracts";
import { assertFenceCurrent, getTurnRecord, markTurnCommitted, markTurnCompleted, parseMergeIntent, prisma, unresolvedConflicts, type JobFenceRef, type TurnRecord } from "@repo/db";
import { createLogger } from "@repo/logger";
import type { PersistFields } from "./persist";
import { notMergedMessage } from "./turn-verdict";
import { mergeCandidate, outcomeMessage, resumeInterruptedMerge, type MergeTurnContext } from "./verified-merge";

const log = createLogger("agent-job");
const FALLBACK_STOP_REASON = "completed";
const MAX_LISTED_CONFLICTS = 10;

export function isCommittedTurn(record: TurnRecord | null): record is TurnRecord {
  return record !== null && (record.status === "COMMITTED" || record.status === "COMPLETED");
}

function storedVerdict(record: TurnRecord): TurnVerdict | undefined {
  const parsed = StoredVerdictKindSchema.safeParse(record.verdict);
  if (!parsed.success) return undefined;
  if (parsed.data === "verified" || parsed.data === "unchecked") return { kind: parsed.data };
  return undefined;
}

async function finishMerge(context: MergeTurnContext, record: TurnRecord): Promise<void> {
  const intent = parseMergeIntent(record.mergeIntent);
  if (intent) {
    const outcome = await resumeInterruptedMerge(context, intent);
    await context.persist({ role: "assistant", type: "text", content: outcomeMessage(outcome, storedVerdict(record) ?? { kind: "verified" }), data: { merge: { merged: outcome.kind === "merged", kind: outcome.kind, resumed: true } } });
    log.info("resumed an interrupted merge", { jobId: context.fence.jobId, kind: outcome.kind });
    return;
  }
  const verdict = storedVerdict(record);
  if (!verdict || record.mergeSha || !record.verifiedTreeHash || !record.commitSha) return;
  const conflicts = await unresolvedConflicts(context.sessionId);
  if (conflicts.length > 0) {
    const blocked: TurnVerdict = { kind: "blocked", reason: "workspace-out-of-sync", detail: `unreconciled interrupted writes: ${conflicts.map((conflict) => conflict.path).slice(0, MAX_LISTED_CONFLICTS).join(", ")}` };
    await context.persist({ role: "assistant", type: "text", content: notMergedMessage(blocked), data: { merge: { merged: false, verdict: blocked.kind } } });
    log.info("replay refused to merge while journal conflicts are unreconciled", { jobId: context.fence.jobId, conflicts: conflicts.length });
    return;
  }
  const outcome = await mergeCandidate(context, { verdict, candidateSha: record.commitSha, verifiedTreeHash: record.verifiedTreeHash });
  log.info("replay merge attempt", { jobId: context.fence.jobId, kind: outcome?.kind });
}

// The turn already ran and committed before the previous worker died. Running
// it again would repeat the model calls, the replies and the charges, so the
// stored result is returned instead. Only the idempotent tail (merge, session
// status) is retried, under the same verdict gate as a live turn.
export async function replayCommittedTurn(input: {
  fence: JobFenceRef;
  record: TurnRecord;
  sessionId: string;
  projectId: string;
  worktreeSessionId: string;
  worktreeDir: string;
  persist: (fields: PersistFields) => Promise<unknown>;
}): Promise<string> {
  const { fence, record, sessionId, projectId, worktreeSessionId, worktreeDir, persist } = input;
  await assertFenceCurrent(fence);
  if (record.status === "COMMITTED") {
    await finishMerge({ fence, projectId, sessionId, worktreeSessionId, worktreeDir, persist }, record);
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
// since the turn started and its subject is a turn commit. Its verification
// result was never stored, so it is adopted as blocked and never merged.
export async function adoptCommitIfPresent(input: { fence: JobFenceRef; record: TurnRecord; worktreeDir: string }): Promise<TurnRecord | null> {
  const { fence, record, worktreeDir } = input;
  if (record.status !== "STARTED" || !record.baseSha) return null;
  const [head, subject] = await Promise.all([worktreeHeadSha(worktreeDir), gitOutput(worktreeDir, ["log", "-1", "--pretty=%s"])]);
  if (!head || head === record.baseSha || !subject?.startsWith(TURN_COMMIT_SUBJECT_PREFIX)) return null;
  await markTurnCommitted(fence, {
    commitSha: head,
    stopReason: FALLBACK_STOP_REASON,
    verificationPassed: false,
    verdict: "blocked",
    verdictReason: "infrastructure: the worker stopped before the verification result was saved",
    verifiedTreeHash: null,
    candidateIdentity: null,
    verifiedIdentity: null,
  });
  log.info("adopted a turn commit that was not recorded before the previous worker died", { jobId: fence.jobId, sha: head });
  return getTurnRecord(fence.jobId);
}
