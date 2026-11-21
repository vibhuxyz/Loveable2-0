import { describe, expect, it } from "bun:test";
import { runBudgetCredits, taskBudgetCredits } from "../src";

const LEVELS = { userRemainingCredits: 500, runCapCredits: 300, runSpentCredits: 100, taskCapCredits: 80 };

describe("nested budgets", () => {
  it("run budget is the tighter of user remaining and run remaining", () => {
    expect(runBudgetCredits(LEVELS)).toBe(200);
    expect(runBudgetCredits({ ...LEVELS, userRemainingCredits: 50 })).toBe(50);
  });

  it("never goes negative", () => {
    expect(runBudgetCredits({ ...LEVELS, runSpentCredits: 900 })).toBe(0);
  });

  it("task budget is capped by the run budget", () => {
    expect(taskBudgetCredits(LEVELS)).toBe(80);
    expect(taskBudgetCredits({ ...LEVELS, taskCapCredits: 999 })).toBe(200);
  });
});
