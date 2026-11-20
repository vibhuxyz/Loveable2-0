import { describe, expect, it } from "bun:test";
import { finishAttempt } from "../src/task-run";

const totals = (lastError: string) => ({ costUsd: 0.02, writtenPaths: ["a.ts"], lastError });

describe("finishAttempt", () => {
  it("completes with the written paths", () => {
    expect(finishAttempt("completed", totals(""))).toEqual({ kind: "completed", costCents: 2, costUsd: 0.02, writtenPaths: ["a.ts"] });
  });

  it("reports a spent task budget", () => {
    expect(finishAttempt("budgetExceeded", totals(""))).toEqual({ kind: "budgetExceeded", costCents: 2, costUsd: 0.02 });
  });

  it("flags a provider that is out of credit so the run can stop once", () => {
    const error = 'OpenAI request failed: 402 [{"error":{"message":"Your prepayment credits are depleted."}}]';
    expect(finishAttempt("fatalError", totals(error))).toEqual({ kind: "providerOutOfCredit", costCents: 2, costUsd: 0.02, error });
  });

  it("keeps other provider errors as an ordinary failed attempt", () => {
    expect(finishAttempt("fatalError", totals("OpenAI request failed: 401 invalid api key"))).toEqual({
      kind: "failed",
      costCents: 2, costUsd: 0.02,
      error: "OpenAI request failed: 401 invalid api key",
    });
    expect(finishAttempt("cancelled", totals(""))).toEqual({ kind: "failed", costCents: 2, costUsd: 0.02, error: "Agent stopped: cancelled" });
  });
});
