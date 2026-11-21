import { describe, expect, it } from "bun:test";
import { finishAttempt } from "../src/task-run";

const ATTEMPT_CREDITS = 170_800;
const totals = (lastError: string) => ({ costCredits: ATTEMPT_CREDITS, writtenPaths: ["a.ts"], lastError });

describe("finishAttempt", () => {
  it("completes with the written paths and the exact credits spent, with no cent rounding", () => {
    expect(finishAttempt("completed", totals(""))).toEqual({ kind: "completed", costCredits: ATTEMPT_CREDITS, writtenPaths: ["a.ts"] });
  });

  it("reports a spent task budget", () => {
    expect(finishAttempt("budgetExceeded", totals(""))).toEqual({ kind: "budgetExceeded", costCredits: ATTEMPT_CREDITS });
  });

  it("flags a provider that is out of credit so the run can stop once", () => {
    const error = 'OpenAI request failed: 402 [{"error":{"message":"Your prepayment credits are depleted."}}]';
    expect(finishAttempt("fatalError", totals(error))).toEqual({ kind: "providerOutOfCredit", costCredits: ATTEMPT_CREDITS, error });
  });

  it("keeps other provider errors as an ordinary failed attempt", () => {
    expect(finishAttempt("fatalError", totals("OpenAI request failed: 401 invalid api key"))).toEqual({
      kind: "failed",
      costCredits: ATTEMPT_CREDITS,
      error: "OpenAI request failed: 401 invalid api key",
    });
    expect(finishAttempt("cancelled", totals(""))).toEqual({ kind: "failed", costCredits: ATTEMPT_CREDITS, error: "Agent stopped: cancelled" });
  });
});
