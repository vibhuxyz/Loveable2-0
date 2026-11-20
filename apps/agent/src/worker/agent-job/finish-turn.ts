import { resolveStopNotice } from "@repo/agent-core";
import { isBalanceTooLow } from "@repo/contracts";
import { assertFenceCurrent, markTurnCommitted, markTurnCompleted, prisma, StaleLeaseError } from "@repo/db";
import { createLogger } from "@repo/logger";
import type { Sandbox } from "@repo/sandbox";
import { autoMergeSession } from "../auto-merge-session";
import { checkpointSession } from "../checkpoint";
import { recordTurnCommit } from "../record-turn-commit";
import type { JobLease } from "./job-lease";
import type { TurnEnv, TurnOutcome } from "./types";

const log = createLogger("agent-job");

export interface FinishInput {
  readonly outcome: TurnOutcome;
  readonly sandbox: Sandbox;
  readonly lease: JobLease;
}

async function reportStoppedTurn(env: TurnEnv, stopReason: string): Promise<string> {
  const { userId, persist } = env.context;
  const postRunUser = await prisma.user.findUnique({ where: { id: userId }, select: { credits: true } });
  const notice = resolveStopNotice(stopReason, isBalanceTooLow(Number(postRunUser?.credits ?? 0n)));
  await persist({
    role: "assistant",
    type: "text",
    content: notice.content,
    data: { stopReason: notice.stopReason },
  });
  return notice.stopReason;
}

async function mergeVerifiedSession(env: TurnEnv): Promise<void> {
  const { job, worktreeSessionId, persist } = env.context;
  const merge = await autoMergeSession(job.projectId, worktreeSessionId);
  await persist({
    role: "assistant",
    type: "text",
    content: merge.merged
      ? "✅ Verified (typecheck + lint passed) and merged to main."
      : merge.conflict
        ? `⚠️ Verification passed, but the merge to main hit a conflict: ${merge.message}. Resolve it in the Diff tab.`
        : `⚠️ Verification passed, but merging to main failed: ${merge.message}. Try Merge in the Diff tab.`,
    data: { merge },
  });
}

async function checkpointAndMerge(env: TurnEnv, input: FinishInput, stopReason: string, prompt: string): Promise<void> {
  const { job, session } = env.context;
  try {
    await checkpointSession(input.sandbox, prompt);
    if (input.outcome.verificationPassed) await mergeVerifiedSession(env);
  } catch (err) {
    log.warn("post-run checkpoint failed", {
      jobId: job.id,
      sessionId: session.id,
      stopReason,
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

async function commitTurn(env: TurnEnv, input: FinishInput, stopReason: string, prompt: string): Promise<void> {
  const { context, runtime } = env;
  const { fence, session, worktreeDir } = context;
  await runtime.flush();
  if (input.lease.isLost) throw new StaleLeaseError(fence.jobId, fence.fencingToken);
  await assertFenceCurrent(fence);
  const turnCommit = await recordTurnCommit({ sessionId: session.id, worktreeDir, prompt });
  log.info("turn commit", { sessionId: session.id, ...turnCommit });
  await markTurnCommitted(fence, {
    commitSha: turnCommit.kind === "committed" ? turnCommit.sha : null,
    stopReason,
    verificationPassed: input.outcome.verificationPassed,
  });
}

export async function finishTurn(env: TurnEnv, input: FinishInput): Promise<string> {
  const { outcome } = input;
  const { fence, session, priorRows } = env.context;
  const stopReason =
    outcome.stopReason !== "completed" && !outcome.verifyGaveUp
      ? await reportStoppedTurn(env, outcome.stopReason)
      : outcome.stopReason;
  const triggeringPrompt = priorRows.at(-1)?.content ?? "";
  await commitTurn(env, input, stopReason, triggeringPrompt);
  if (stopReason !== "fatalError") await checkpointAndMerge(env, input, stopReason, triggeringPrompt);
  await assertFenceCurrent(fence);
  await prisma.session.update({
    where: { id: session.id },
    data: { status: stopReason === "fatalError" ? "ERROR" : "IDLE" },
  });
  await markTurnCompleted(fence);
  return stopReason;
}
