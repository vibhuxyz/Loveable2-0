import { attemptTimeoutReason, withAttemptDeadline } from "./attempt-deadline";
import {
  DEFAULT_ATTEMPT_TIMEOUT_MS,
  TASK_BUDGET_EXCEEDED_REASON,
  VERIFICATION_FAILED_PREFIX,
  WALLET_EXHAUSTED_REASON,
} from "./constants";
import type {
  AttemptOutcome,
  AttemptRecord,
  ExecutableTask,
  ExecutorOptions,
  ExecutorPorts,
  TaskResult,
} from "./types";

interface AttemptContext {
  task: ExecutableTask;
  ports: ExecutorPorts;
  signal: AbortSignal;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function runAttemptSafely(
  context: AttemptContext,
  attemptNumber: number,
  previousError: string | undefined,
): Promise<AttemptOutcome | "aborted"> {
  const { task, ports, signal } = context;
  try {
    return await ports.runAttempt({ task, attemptNumber, previousError, signal });
  } catch (error) {
    if (signal.aborted || isAbortError(error)) return "aborted";
    const message = error instanceof Error ? error.message : String(error);
    return { kind: "failed", costCredits: 0, error: `Attempt crashed: ${message}` };
  }
}

type SpentOutcome = Exclude<AttemptOutcome, { kind: "walletExhausted" }>;

async function verifyOutcome(
  context: AttemptContext,
  outcome: SpentOutcome,
): Promise<SpentOutcome> {
  if (outcome.kind !== "completed") return outcome;
  const verdict = await context.ports.verifyTask(context.task, context.signal);
  if (verdict.ok) return outcome;
  return {
    kind: "failed",
    costCredits: outcome.costCredits,
    error: `${VERIFICATION_FAILED_PREFIX}${verdict.error}`,
  };
}

function toRecord(
  taskId: string,
  attemptNumber: number,
  outcome: SpentOutcome | "aborted",
  durationMs: number,
): AttemptRecord {
  if (outcome === "aborted") {
    return { taskId, attemptNumber, status: "cancelled", costCredits: 0, durationMs };
  }
  switch (outcome.kind) {
    case "completed":
      return {
        taskId,
        attemptNumber,
        status: "succeeded",
        costCredits: outcome.costCredits,
        durationMs,
        commitSha: outcome.commitSha,
      };
    case "failed":
      return {
        taskId,
        attemptNumber,
        status: "failed",
        costCredits: outcome.costCredits,
        durationMs,
        error: outcome.error,
      };
    case "budgetExceeded":
      return {
        taskId,
        attemptNumber,
        status: "budgetExceeded",
        costCredits: outcome.costCredits,
        durationMs,
        error: TASK_BUDGET_EXCEEDED_REASON,
      };
    case "providerOutOfCredit":
      return {
        taskId,
        attemptNumber,
        status: "failed",
        costCredits: outcome.costCredits,
        durationMs,
        error: outcome.error,
      };
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
}

type RawOutcome = AttemptOutcome | "aborted";

interface AttemptPlan {
  attemptNumber: number;
  previousError: string | undefined;
  timeoutMs: number;
}

async function attemptAndVerify(context: AttemptContext, plan: AttemptPlan): Promise<RawOutcome> {
  const raw = await runAttemptSafely(context, plan.attemptNumber, plan.previousError);
  if (raw === "aborted" || raw.kind === "walletExhausted") return raw;
  return verifyOutcome(context, raw);
}

function isKeptAfterDeadline(outcome: RawOutcome): boolean {
  return outcome !== "aborted" && (outcome.kind === "completed" || outcome.kind === "walletExhausted");
}

async function runBoundedAttempt(context: AttemptContext, plan: AttemptPlan): Promise<RawOutcome> {
  const { value, isTimedOut } = await withAttemptDeadline(context.signal, plan.timeoutMs, (signal) =>
    attemptAndVerify({ ...context, signal }, plan),
  );
  if (!isTimedOut || isKeptAfterDeadline(value)) return value;
  const costCredits = value === "aborted" ? 0 : value.costCredits;
  return { kind: "failed", costCredits, error: attemptTimeoutReason(plan.timeoutMs) };
}

export async function runTaskWithRetries(
  task: ExecutableTask,
  ports: ExecutorPorts,
  options: Pick<ExecutorOptions, "maxAttemptsPerTask" | "attemptTimeoutMs">,
  signal: AbortSignal,
): Promise<TaskResult> {
  const context: AttemptContext = { task, ports, signal };
  const timeoutMs = options.attemptTimeoutMs ?? DEFAULT_ATTEMPT_TIMEOUT_MS;
  let spentCredits = 0;
  let previousError: string | undefined;
  let attemptsMade = task.attemptsMade;

  for (let index = 0; index < options.maxAttemptsPerTask; index++) {
    attemptsMade += 1;
    const startedAt = ports.now();
    const outcome = await runBoundedAttempt(context, { attemptNumber: attemptsMade, previousError, timeoutMs });
    if (outcome !== "aborted" && outcome.kind === "walletExhausted") {
      return { status: "halted", spentCredits, attemptsMade: attemptsMade - 1, reason: WALLET_EXHAUSTED_REASON, cause: "wallet" };
    }
    const record = toRecord(task.id, attemptsMade, outcome, ports.now() - startedAt);
    await ports.recordAttempt(record);
    spentCredits += record.costCredits;

    if (outcome !== "aborted" && outcome.kind === "providerOutOfCredit") {
      return { status: "halted", spentCredits, attemptsMade, reason: outcome.error, cause: "provider" };
    }
    if (record.status === "succeeded") return { status: "done", spentCredits, attemptsMade };
    if (record.status === "cancelled") return { status: "cancelled", spentCredits, attemptsMade };
    previousError = record.error;
    if (record.status === "budgetExceeded") break;
  }
  return {
    status: "failed",
    spentCredits,
    attemptsMade,
    reason: previousError ?? "Task failed",
  };
}
