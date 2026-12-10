import type { TaskStatus } from "@repo/contracts";
import type { SchedulableTask, WaitingTask } from "../scheduler";

export interface ExecutableTask extends SchedulableTask {
  title: string;
  attemptsMade: number;
}

export interface AttemptInput {
  task: ExecutableTask;
  attemptNumber: number;
  previousError: string | undefined;
  signal: AbortSignal;
}

interface Spend {
  costCredits: number;
}

export type AttemptOutcome =
  | (Spend & { kind: "completed"; commitSha?: string | undefined })
  | (Spend & { kind: "failed"; error: string })
  | (Spend & { kind: "budgetExceeded" })
  | (Spend & { kind: "providerOutOfCredit"; error: string })
  | (Spend & { kind: "walletExhausted" });

export type VerifyOutcome = { ok: true } | { ok: false; error: string };

export type AttemptStatus =
  | "succeeded"
  | "failed"
  | "budgetExceeded"
  | "cancelled";

export interface AttemptRecord {
  taskId: string;
  attemptNumber: number;
  status: AttemptStatus;
  costCredits: number;
  durationMs: number;
  error?: string | undefined;
  commitSha?: string | undefined;
}

export interface ExecutorPorts {
  runAttempt(input: AttemptInput): Promise<AttemptOutcome>;
  verifyTask(task: ExecutableTask, signal: AbortSignal): Promise<VerifyOutcome>;
  setTaskStatus(taskId: string, status: TaskStatus): Promise<void>;
  recordAttempt(record: AttemptRecord): Promise<void>;
  now(): number;
  remainingBudgetCredits?(): Promise<number>;
}

export interface ExecutorOptions {
  maxConcurrent: number;
  maxAttemptsPerTask: number;
  attemptTimeoutMs?: number | undefined;
  budgetCredits: number;
  estimatedCostCredits: number;
  estimateCreditsFor?: ((taskId: string) => number) | undefined;
  retryFailed: boolean;
}

export type HaltCause = "provider" | "wallet";

export type RunOutcome =
  | "completed"
  | "partial"
  | "cancelled"
  | "budget_exhausted"
  | "provider_out_of_credit";

export interface RunSummary {
  outcome: RunOutcome;
  haltReason?: string | undefined;
  done: string[];
  failed: string[];
  blocked: string[];
  unstarted: string[];
  spentCredits: number;
  waiting: WaitingTask[];
}

export type TaskResult =
  | { status: "done"; spentCredits: number; attemptsMade: number }
  | { status: "failed"; spentCredits: number; attemptsMade: number; reason: string }
  | { status: "cancelled"; spentCredits: number; attemptsMade: number }
  | { status: "halted"; spentCredits: number; attemptsMade: number; reason: string; cause: HaltCause };
