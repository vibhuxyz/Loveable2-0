import { describe, expect, it } from "bun:test";
import type { AttemptInput, AttemptOutcome, AttemptRecord, ExecutableTask, ExecutorPorts } from "../src/executor";
import { attemptTimeoutReason } from "../src/executor/attempt-deadline";
import { runTaskWithRetries } from "../src/executor/run-task";

const TIMEOUT_MS = 30;
const TASK: ExecutableTask = { id: "page", title: "Page", status: "pending", dependsOn: [], owns: ["src/app/page.tsx"], attemptsMade: 0 };

function waitForAbort(signal: AbortSignal): Promise<AttemptOutcome> {
  return new Promise((resolve) => {
    signal.addEventListener("abort", () => resolve({ kind: "failed", costCredits: 4, error: "Agent stopped: cancelled" }));
  });
}

function ports(attempt: (input: AttemptInput) => Promise<AttemptOutcome>): ExecutorPorts & { records: AttemptRecord[] } {
  const records: AttemptRecord[] = [];
  return {
    records,
    runAttempt: attempt,
    verifyTask: async () => ({ ok: true }),
    setTaskStatus: async () => undefined,
    recordAttempt: async (record) => {
      records.push(record);
    },
    now: () => 0,
  };
}

describe("attempt deadline", () => {
  it("fails a hung attempt with a timeout reason and retries it", async () => {
    const harness = ports(async (input) =>
      input.attemptNumber === 1 ? waitForAbort(input.signal) : { kind: "completed", costCredits: 2 },
    );
    const result = await runTaskWithRetries(
      TASK,
      harness,
      { maxAttemptsPerTask: 3, attemptTimeoutMs: TIMEOUT_MS },
      new AbortController().signal,
    );
    expect(result).toEqual({ status: "done", spentCredits: 6, attemptsMade: 2 });
    expect(harness.records.map((record) => [record.status, record.error])).toEqual([
      ["failed", attemptTimeoutReason(TIMEOUT_MS)],
      ["succeeded", undefined],
    ]);
  });

  it("treats a stopped run as cancelled, not as a timeout", async () => {
    const controller = new AbortController();
    const harness = ports(async () => {
      controller.abort();
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    });
    const result = await runTaskWithRetries(TASK, harness, { maxAttemptsPerTask: 3, attemptTimeoutMs: TIMEOUT_MS }, controller.signal);
    expect(result.status).toBe("cancelled");
    expect(harness.records.map((record) => record.status)).toEqual(["cancelled"]);
  });

  it("keeps an attempt that finished before the deadline", async () => {
    const harness = ports(async () => ({ kind: "completed", costCredits: 1 }));
    const result = await runTaskWithRetries(TASK, harness, { maxAttemptsPerTask: 1, attemptTimeoutMs: TIMEOUT_MS }, new AbortController().signal);
    expect(result.status).toBe("done");
  });

  it("names the limit in minutes for real deadlines", () => {
    expect(attemptTimeoutReason(20 * 60_000)).toBe("Attempt timed out after 20 min");
  });
});
