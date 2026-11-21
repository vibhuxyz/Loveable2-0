import { describe, expect, it } from "bun:test";
import type { TaskStatus } from "@repo/contracts";
import {
  executeRun,
  type AttemptOutcome,
  type ExecutableTask,
  type ExecutorOptions,
  type ExecutorPorts,
} from "../src";

const never = new AbortController().signal;

const OPTIONS: ExecutorOptions = {
  maxConcurrent: 1,
  maxAttemptsPerTask: 3,
  budgetCredits: 1000,
  estimatedCostCredits: 10,
  retryFailed: false,
};

function task(id: string, dependsOn: string[] = []): ExecutableTask {
  return { id, title: id, status: "pending", dependsOn, owns: [`src/${id}/**`], attemptsMade: 0 };
}

function portsFor(script: {
  attempt: (taskId: string) => AttemptOutcome;
  remainingBudgetCredits?: () => Promise<number>;
}): { ports: ExecutorPorts; started: string[]; statuses: Map<string, TaskStatus> } {
  const started: string[] = [];
  const statuses = new Map<string, TaskStatus>();
  const ports: ExecutorPorts = {
    async runAttempt(input) {
      started.push(input.task.id);
      return script.attempt(input.task.id);
    },
    async verifyTask() {
      return { ok: true };
    },
    async setTaskStatus(taskId, status) {
      statuses.set(taskId, status);
    },
    async recordAttempt() {},
    now: () => 0,
    ...(script.remainingBudgetCredits ? { remainingBudgetCredits: script.remainingBudgetCredits } : {}),
  };
  return { ports, started, statuses };
}

describe("wallet budget", () => {
  it("pauses before a task it cannot pay for and starts nothing", async () => {
    const { ports, started } = portsFor({
      attempt: () => ({ kind: "completed", costCredits: 0 }),
      remainingBudgetCredits: async () => 5,
    });
    const summary = await executeRun([task("a")], ports, { ...OPTIONS, estimatedCostCredits: 30 }, never);
    expect(summary.outcome).toBe("budget_exhausted");
    expect(started).toEqual([]);
    expect(summary.waiting[0]?.reason.kind).toBe("budget");
  });

  it("lets tasks that cost nothing run on an empty wallet", async () => {
    const { ports, started } = portsFor({
      attempt: () => ({ kind: "completed", costCredits: 0 }),
      remainingBudgetCredits: async () => 0,
    });
    const summary = await executeRun(
      [task("schema"), task("page", ["schema"])],
      ports,
      { ...OPTIONS, estimateCreditsFor: (taskId) => (taskId === "schema" ? 0 : 40) },
      never,
    );
    expect(started).toEqual(["schema"]);
    expect(summary.done).toEqual(["schema"]);
    expect(summary.outcome).toBe("budget_exhausted");
    expect(summary.unstarted).toEqual(["page"]);
  });

  it("picks up money added during the run and keeps going", async () => {
    let remaining = 20;
    const { ports, started } = portsFor({
      attempt: (taskId) => {
        if (taskId === "a") remaining = 500;
        return { kind: "completed", costCredits: 0 };
      },
      remainingBudgetCredits: async () => remaining,
    });
    const summary = await executeRun(
      [task("a"), task("b", ["a"]), task("c", ["b"])],
      ports,
      { ...OPTIONS, estimatedCostCredits: 15 },
      never,
    );
    expect(summary.outcome).toBe("completed");
    expect(started).toEqual(["a", "b", "c"]);
  });

  it("pauses the run, leaves the task pending and spends no retry when the wallet refuses an attempt", async () => {
    const { ports, started, statuses } = portsFor({
      attempt: (taskId) => (taskId === "a" ? { kind: "walletExhausted", costCredits: 0 } : { kind: "completed", costCredits: 0 }),
    });
    const summary = await executeRun([task("a"), task("b")], ports, OPTIONS, never);
    expect(summary.outcome).toBe("budget_exhausted");
    expect(started).toEqual(["a"]);
    expect(summary.failed).toEqual([]);
    expect(summary.unstarted).toEqual(["a", "b"]);
    expect(statuses.get("a")).toBe("pending");
  });
});

describe("a task that hits its own spending cap", () => {
  it("pauses the run as a spending limit instead of reporting a provider failure", async () => {
    const { ports } = portsFor({ attempt: () => ({ kind: "budgetExceeded", costCredits: 200 }) });
    const summary = await executeRun([task("a")], ports, OPTIONS, never);
    expect(summary.failed).toEqual(["a"]);
    expect(summary.outcome).toBe("budget_exhausted");
  });

  it("stays partial when a task fails for another reason", async () => {
    const { ports } = portsFor({ attempt: () => ({ kind: "failed", costCredits: 1, error: "type error" }) });
    const summary = await executeRun([task("a")], ports, OPTIONS, never);
    expect(summary.outcome).toBe("partial");
  });
});
