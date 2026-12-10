import { resolveStopNotice } from "@repo/agent-core";
import { isBalanceTooLow, storedVerdictKind, verdictReason, type TurnVerdict } from "@repo/contracts";
import { assertFenceCurrent, markTurnCommitted, markTurnCompleted, prisma, StaleLeaseError } from "@repo/db";
import { createLogger } from "@repo/logger";
import type { Sandbox } from "@repo/sandbox";
import { treeOf } from "@repo/tools";
import { findShadowedRouteRoots } from "@repo/verify";
import { checkpointSession } from "../checkpoint";
import { recordTurnCommit } from "../record-turn-commit";
import { worktreeHeadSha } from "../replay-turn";
import type { ReviewOutcome } from "../testing-agent";
import { decideVerdict } from "../turn-verdict";
import { mergeCandidate, type CandidateTurn } from "../verified-merge";
import type { JobLease } from "./job-lease";
import type { TurnEnv, TurnOutcome } from "./types";

const log = createLogger("agent-job");

export interface FinishInput {
  readonly outcome: TurnOutcome;
  readonly sandbox: Sandbox;
  readonly lease: JobLease;
  readonly review?: ReviewOutcome;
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

function guardedVerdict(verdict: TurnVerdict, worktreeDir: string): TurnVerdict {
  if (verdict.kind !== "verified" && verdict.kind !== "unchecked") return verdict;
  const shadowed = findShadowedRouteRoots(worktreeDir);
  return shadowed ? { kind: "blocked", reason: "route-root-shadowed", detail: shadowed.message } : verdict;
}

function turnVerdict(input: FinishInput): TurnVerdict {
  if (!input.outcome.verificationPassed && input.outcome.verifyResults.length === 0) {
    return { kind: "blocked", reason: "cancelled", detail: "the turn stopped before verification ran" };
  }
  const compileReasons = input.outcome.verifyResults.filter((result) => !result.ok).map((result) => `${result.check} failed`);
  return decideVerdict({ compilePassed: input.outcome.verificationPassed, compileReasons, review: input.review });
}

async function commitTurn(env: TurnEnv, input: FinishInput, stopReason: string, prompt: string): Promise<CandidateTurn | undefined> {
  const { context, runtime } = env;
  const { fence, session, worktreeDir } = context;
  await runtime.flush();
  if (input.lease.isLost) throw new StaleLeaseError(fence.jobId, fence.fencingToken);
  await assertFenceCurrent(fence);
  const turnCommit = await recordTurnCommit({ sessionId: session.id, worktreeDir, prompt });
  log.info("turn commit", { sessionId: session.id, ...turnCommit });
  const verdict = guardedVerdict(turnVerdict(input), worktreeDir);
  const candidateSha = await worktreeHeadSha(worktreeDir);
  const candidateTree = candidateSha ? await treeOf(worktreeDir, candidateSha) : null;
  await markTurnCommitted(fence, {
    commitSha: candidateSha,
    stopReason,
    verificationPassed: input.outcome.verificationPassed,
    verdict: storedVerdictKind(verdict),
    verdictReason: verdictReason(verdict),
    verifiedTreeHash: candidateTree,
  });
  if (!candidateSha || !candidateTree) return undefined;
  return { verdict, candidateSha, verifiedTreeHash: candidateTree };
}

async function checkpointAndMerge(env: TurnEnv, input: FinishInput, candidate: CandidateTurn, prompt: string): Promise<void> {
  const { job, session, fence, worktreeSessionId, worktreeDir, persist } = env.context;
  try {
    await checkpointSession(input.sandbox, prompt);
    await mergeCandidate({ fence, projectId: job.projectId, sessionId: session.id, worktreeSessionId, worktreeDir, persist }, candidate);
  } catch (err) {
    if (err instanceof StaleLeaseError) throw err;
    log.warn("post-run checkpoint or merge failed", {
      jobId: job.id,
      sessionId: session.id,
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function finishTurn(env: TurnEnv, input: FinishInput): Promise<string> {
  const { outcome } = input;
  const { fence, session, priorRows } = env.context;
  const stopReason =
    outcome.stopReason !== "completed" && !outcome.verifyGaveUp
      ? await reportStoppedTurn(env, outcome.stopReason)
      : outcome.stopReason;
  const triggeringPrompt = priorRows.at(-1)?.content ?? "";
  const candidate = await commitTurn(env, input, stopReason, triggeringPrompt);
  if (stopReason !== "fatalError" && candidate) await checkpointAndMerge(env, input, candidate, triggeringPrompt);
  await assertFenceCurrent(fence);
  await prisma.session.update({
    where: { id: session.id },
    data: { status: stopReason === "fatalError" ? "ERROR" : "IDLE" },
  });
  await markTurnCompleted(fence);
  return stopReason;
}
