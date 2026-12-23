import { resolveStopNotice } from "@repo/agent-core";
import { isBalanceTooLow, storedVerdictKind, verdictReason, type TurnVerdict, type VerificationIdentity } from "@repo/contracts";
import { assertFenceCurrent, markTurnCommitted, markTurnCompleted, prisma, StaleLeaseError } from "@repo/db";
import { createLogger } from "@repo/logger";
import type { Sandbox } from "@repo/sandbox";
import { treeOf } from "@repo/tools";
import { findShadowedRouteRoots } from "@repo/verify";
import { projectRepoPath } from "@repo/workspace";
import { checkpointSession } from "../checkpoint";
import { LockTimeoutError, withMergeThenWorkspace } from "../locks";
import { recordTurnCommit } from "../record-turn-commit";
import { worktreeHeadSha } from "../replay-turn";
import type { ReviewOutcome } from "../testing-agent";
import { decideVerdict } from "../turn-verdict";
import { saveThumbnail } from "../thumbnail";
import { mergeCandidate, type CandidateTurn } from "../verified-merge";
import { clearRevisions, collectIdentity, revisionState, revisionVerdict, treeHashOf } from "../workspace-revision";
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

async function currentVerdict(input: FinishInput, worktreeDir: string, override: TurnVerdict | undefined): Promise<TurnVerdict> {
  if (override) return override;
  const verdict = guardedVerdict(turnVerdict(input), worktreeDir);
  const current = await treeHashOf(worktreeDir);
  if (!current.ok) return verdict.kind === "verified" || verdict.kind === "unchecked" ? { kind: "blocked", reason: "workspace-out-of-sync", detail: current.reason } : verdict;
  return revisionVerdict(verdict, revisionState(worktreeDir), current.treeHash);
}

function committedVerdict(verdict: TurnVerdict, verifiedTree: string | undefined, candidateTree: string | null): TurnVerdict {
  if (verdict.kind !== "verified" && verdict.kind !== "unchecked") return verdict;
  if (candidateTree && candidateTree === verifiedTree) return verdict;
  return { kind: "blocked", reason: "changed-after-verify", detail: `the committed tree ${candidateTree ?? "(none)"} is not the verified tree ${verifiedTree ?? "(none)"}` };
}

async function commitTurn(env: TurnEnv, input: FinishInput, turn: { stopReason: string; prompt: string; override?: TurnVerdict }): Promise<CandidateTurn | undefined> {
  const { context, runtime } = env;
  const { fence, session, worktreeDir } = context;
  await runtime.flush();
  if (input.lease.isLost) throw new StaleLeaseError(fence.jobId, fence.fencingToken);
  await assertFenceCurrent(fence);
  const checked = await currentVerdict(input, worktreeDir, turn.override);
  const turnCommit = await recordTurnCommit({ sessionId: session.id, worktreeDir, prompt: turn.prompt });
  log.info("turn commit", { sessionId: session.id, ...turnCommit });
  const candidateSha = await worktreeHeadSha(worktreeDir);
  const candidateTree = candidateSha ? await treeOf(worktreeDir, candidateSha) : null;
  const verdict = committedVerdict(checked, revisionState(worktreeDir).compile?.treeHash, candidateTree);
  const candidateIdentity: VerificationIdentity | null = candidateTree ? await collectIdentity(worktreeDir, candidateTree) : null;
  await markTurnCommitted(fence, {
    commitSha: candidateSha,
    stopReason: turn.stopReason,
    verificationPassed: input.outcome.verificationPassed,
    verdict: storedVerdictKind(verdict),
    verdictReason: verdictReason(verdict),
    verifiedTreeHash: candidateTree,
    candidateIdentity,
    verifiedIdentity: verdict.kind === "verified" ? candidateIdentity : null,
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

async function commitAndMerge(env: TurnEnv, input: FinishInput, turn: { stopReason: string; prompt: string; override?: TurnVerdict }): Promise<void> {
  const candidate = await commitTurn(env, input, turn);
  if (turn.stopReason !== "fatalError" && candidate) await checkpointAndMerge(env, input, candidate, turn.prompt);
}

async function commitAndMergeLocked(env: TurnEnv, input: FinishInput, turn: { stopReason: string; prompt: string }): Promise<void> {
  const { job, worktreeDir } = env.context;
  try {
    await withMergeThenWorkspace({ repoDir: projectRepoPath(job.projectId), worktreeDir }, () => commitAndMerge(env, input, turn));
  } catch (error) {
    if (!(error instanceof LockTimeoutError)) throw error;
    log.warn("finishing without the merge lock", { jobId: job.id, reason: error.message });
    await commitAndMerge(env, input, { ...turn, override: { kind: "blocked", reason: "infrastructure", detail: error.message } });
  }
}

export async function finishTurn(env: TurnEnv, input: FinishInput): Promise<string> {
  const { outcome } = input;
  const { fence, session, priorRows, worktreeDir } = env.context;
  const stopReason =
    outcome.stopReason !== "completed" && !outcome.verifyGaveUp
      ? await reportStoppedTurn(env, outcome.stopReason)
      : outcome.stopReason;
  const triggeringPrompt = priorRows.at(-1)?.content ?? "";
  await commitAndMergeLocked(env, input, { stopReason, prompt: triggeringPrompt });
  clearRevisions(worktreeDir);
  if (outcome.verificationPassed) await saveThumbnail(env.context.job.projectId, worktreeDir);
  await assertFenceCurrent(fence);
  await prisma.session.update({
    where: { id: session.id },
    data: { status: stopReason === "fatalError" ? "ERROR" : "IDLE" },
  });
  await markTurnCompleted(fence);
  return stopReason;
}
