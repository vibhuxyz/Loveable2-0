import { OpenAiProvider, runAgentLoop, type Message as CoreMessage } from "@repo/agent-core";
import { AGENT_LOOP_LIMITS, creditsToUsd, loopSpendLimits } from "@repo/contracts";
import type { VerifyOutcome } from "@repo/decision-engine";
import { createLogger } from "@repo/logger";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import { describeAttemptChanges } from "../attempt-diff";
import { currentTurnText } from "../current-turn-text";
import { hintMessageForTurn } from "../error-hints";
import { createJobInteractiveTools } from "../interactive-tools";
import { reserveForJob } from "../job-wallet";
import { effortLoopBudget } from "../session-run-model";
import { summarizeVerificationFailure } from "../verification-summary";
import { runVerifyStep } from "../verify-step";
import { MAX_VERIFY_ATTEMPTS } from "./constants";
import type { PreparedTurn } from "./prepare-turn";
import type { RoutedTurn } from "./route-turn";
import type { TurnEnv, TurnOutcome } from "./types";

const log = createLogger("agent-job");

type VerifyReport = Awaited<ReturnType<typeof runVerifyStep>>;

function unverified(stopReason: string): TurnOutcome {
  return { stopReason, verificationPassed: false, verifyGaveUp: false, verifyResults: [] };
}

async function seedTurnMessages(env: TurnEnv, prepared: PreparedTurn, routed: RoutedTurn): Promise<void> {
  const { messages, effectiveRows } = prepared;
  if (routed.blueprintOutcome?.kind === "single-pass") {
    messages.push({ role: "user", type: "text", content: routed.blueprintOutcome.brief });
  }
  const errorHints = await hintMessageForTurn(currentTurnText(effectiveRows), env.context.worktreeDir);
  if (errorHints.skipped.length > 0) log.info("error hints skipped", { sessionId: env.context.session.id, skipped: errorHints.skipped });
  if (errorHints.message) messages.push({ role: "user", type: "text", content: errorHints.message });
}

async function runChatLoop(env: TurnEnv, messages: CoreMessage[], sessionModel: string, attempt: number): Promise<string> {
  const { context, provider, signal, runtime, emit, effort } = env;
  const { job, session, userId, worktreeSessionId, persist } = context;
  const deadlineAt = Date.now() + AGENT_LOOP_LIMITS.loopDeadlineMs;
  const interactiveTools = createJobInteractiveTools({
    projectId: job.projectId,
    sessionId: session.id,
    worktreeSessionId,
    signal,
    deadlineAt,
    persist,
  });
  const guard = guardTools([...ALL_TOOLS, ...interactiveTools]);
  const attemptCredits = await reserveForJob({ userId, jobId: job.id });
  const stopReason = await runAgentLoop({
    usagePurpose: "chat",
    messages,
    tools: guard.tools,
    provider: provider ?? new OpenAiProvider({ model: sessionModel }),
    runtime,
    emit,
    budget: {
      ...effortLoopBudget(loopSpendLimits(attemptCredits), AGENT_LOOP_LIMITS.maxIterations, effort, creditsToUsd(attemptCredits)),
      deadline: deadlineAt,
    },
    signal,
    sessionId: session.id,
  });
  log.info("run guard stats", { sessionId: session.id, attempt, ...guard.stats() });
  return stopReason;
}

async function persistGiveUp(env: TurnEnv, verify: VerifyReport): Promise<void> {
  await env.context.persist({
    role: "assistant",
    type: "text",
    content: verify.stuck
      ? `❌ Verification failed and the same errors came back, so I stopped. ${summarizeVerificationFailure(verify.results)} Retrying will not help until the failing code changes.`
      : `❌ Verification still failing after ${MAX_VERIFY_ATTEMPTS} attempts. ${summarizeVerificationFailure(verify.results)}`,
    data: { stopReason: "fatalError", verification: verify.results },
  });
}

async function queueVerifyFix(env: TurnEnv, messages: CoreMessage[], outputText: string): Promise<void> {
  const changes = await describeAttemptChanges(env.context.worktreeDir);
  messages.push({
    role: "user",
    type: "text",
    content: [
      "Running verification checks on your changes found real errors — fix them, then\nstop. Do not describe the fix, make it with edit_file/write_file.",
      outputText,
      ...(changes ? [changes] : []),
    ].join("\n\n"),
  });
  await env.context.persist({
    role: "user",
    type: "text",
    content: `Verification failed, retrying:\n${outputText}`,
    data: { verificationRetry: true },
  });
}

export async function runChatTurn(env: TurnEnv, prepared: PreparedTurn, routed: RoutedTurn): Promise<TurnOutcome> {
  await seedTurnMessages(env, prepared, routed);
  const verifyHistory: VerifyOutcome[] = [];
  for (let attempt = 0; attempt <= MAX_VERIFY_ATTEMPTS; attempt++) {
    const stopReason = await runChatLoop(env, prepared.messages, routed.sessionModel, attempt);
    if (stopReason !== "completed") return unverified(stopReason);
    await env.runtime.flush();
    const verify = await runVerifyStep({
      sessionId: env.context.session.id,
      worktreeDir: env.context.worktreeDir,
      maxAttempts: MAX_VERIFY_ATTEMPTS,
      history: verifyHistory,
    });
    if (verify.passed) return { stopReason, verificationPassed: true, verifyGaveUp: false, verifyResults: verify.results };
    if (!verify.shouldRetry) {
      await persistGiveUp(env, verify);
      return { stopReason: "fatalError", verificationPassed: false, verifyGaveUp: true, verifyResults: [] };
    }
    await queueVerifyFix(env, prepared.messages, verify.outputText);
  }
  return unverified("completed");
}
