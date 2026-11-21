import type { WaitingTask } from "../scheduler";
import { idsWithStatus, type TaskState } from "./task-state";
import type { ExecutableTask, HaltCause, RunOutcome, RunSummary } from "./types";

interface SummaryInput {
  tasks: readonly ExecutableTask[];
  states: ReadonlyMap<string, TaskState>;
  waiting: WaitingTask[];
  spentCredits: number;
  wasCancelled: boolean;
  haltReason: string | undefined;
  haltCause: HaltCause | undefined;
  cappedTaskIds: ReadonlySet<string>;
}

function outcomeFor(input: SummaryInput, unstarted: string[]): RunOutcome {
  if (input.wasCancelled) return "cancelled";
  if (input.haltReason !== undefined) {
    return input.haltCause === "wallet" ? "budget_exhausted" : "provider_out_of_credit";
  }
  if (unstarted.length === 0 && input.waiting.length === 0) {
    const allDone = input.tasks.every((task) => input.states.get(task.id)?.status === "done");
    if (allDone) return "completed";
  }
  const failedIds = idsWithStatus(input.tasks, input.states, "failed");
  const isOnlyTaskCaps = failedIds.length > 0 && failedIds.every((id) => input.cappedTaskIds.has(id));
  if (isOnlyTaskCaps) return "budget_exhausted";
  const isBudgetStalled = input.waiting.some((entry) => entry.reason.kind === "budget");
  return isBudgetStalled ? "budget_exhausted" : "partial";
}

export function summarize(input: SummaryInput): RunSummary {
  const { tasks, states } = input;
  const unstarted = idsWithStatus(tasks, states, "pending");
  return {
    outcome: outcomeFor(input, unstarted),
    done: idsWithStatus(tasks, states, "done"),
    failed: idsWithStatus(tasks, states, "failed"),
    blocked: idsWithStatus(tasks, states, "blocked"),
    unstarted,
    spentCredits: input.spentCredits,
    waiting: input.waiting,
    haltReason: input.haltReason,
  };
}
