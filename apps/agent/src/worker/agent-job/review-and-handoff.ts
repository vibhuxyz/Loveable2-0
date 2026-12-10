import type { Message as CoreMessage } from "@repo/agent-core";
import { canMerge, storedVerdictKind, type VerificationResult } from "@repo/contracts";
import { runHandoffAgent } from "../handoff-agent";
import { reviewAfterVerification, type ReviewOutcome } from "../testing-agent";
import { decideVerdict } from "../turn-verdict";
import type { TurnEnv } from "./types";

export interface ReviewInput {
  readonly verifyResults: VerificationResult[];
  readonly messages: CoreMessage[];
  readonly memorySection: string;
}

export async function reviewAndHandoff(env: TurnEnv, input: ReviewInput): Promise<ReviewOutcome> {
  const { context, provider, plan, effort, requestedModel, runtime, emit, signal } = env;
  const { job, session, userId, worktreeDir, persist } = context;
  const review = await reviewAfterVerification({
    projectId: job.projectId,
    sessionId: session.id,
    userId,
    worktreeDir,
    verifyResults: input.verifyResults,
    sessionModel: requestedModel,
    plan,
    effort,
    ...(provider ? { provider } : {}),
    runtime,
    emit,
    signal,
    persist,
    messages: input.messages,
    jobId: job.id,
  });
  const verdict = decideVerdict({ compilePassed: true, compileReasons: [], review });
  if (!canMerge(verdict)) return review;
  await runHandoffAgent({
    projectId: job.projectId,
    sessionId: session.id,
    jobId: job.id,
    verdict: storedVerdictKind(verdict),
    openItems: review.remaining,
    sessionModel: requestedModel,
    plan,
    effort,
    worktreeDir,
    memory: input.memorySection,
    verifyResults: input.verifyResults,
    testingNotes: review.notes,
    ...(provider ? { provider } : {}),
    runtime,
    emit,
    signal,
    persist,
  });
  return review;
}
