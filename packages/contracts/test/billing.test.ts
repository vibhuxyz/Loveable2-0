import { describe, expect, it } from "bun:test";
import {
  AGENT_LOOP_LIMITS,
  AVAILABLE_MODELS,
  PLAN_CATALOG,
  PLAN_IDS,
  UpgradePlanRequest,
  canUpgradePlan,
  canUseModel,
  creditsToUsd,
  defaultModeFor,
  loopSpendLimits,
  requiredPlanFor,
  usdToCredits,
} from "../src";

describe("credits", () => {
  it("converts dollars and credits both ways", () => {
    expect(usdToCredits(10)).toBe(10_000_000);
    expect(creditsToUsd(243_536_591)).toBeCloseTo(243.54, 2);
  });

  it("never reports a negative balance", () => {
    expect(creditsToUsd(-5)).toBe(0);
  });

  it("rounds a partial credit up so spend is never under-charged", () => {
    expect(usdToCredits(0.0000015)).toBe(2);
  });
});

describe("loopSpendLimits", () => {
  it("caps cost at the per-run ceiling when the balance is large", () => {
    expect(loopSpendLimits(243_536_591)).toEqual({
      maxTokens: AGENT_LOOP_LIMITS.maxTokens,
      maxCostUsd: AGENT_LOOP_LIMITS.maxCostUsd,
    });
  });

  it("caps cost at the balance when the balance is small", () => {
    expect(loopSpendLimits(1_500_000).maxCostUsd).toBe(1.5);
  });

  it("does not tie the token ceiling to the balance", () => {
    expect(loopSpendLimits(10).maxTokens).toBe(AGENT_LOOP_LIMITS.maxTokens);
  });
});

describe("plan model access", () => {
  it("gives FREE only efficient models", () => {
    expect(canUseModel("FREE", "claude-haiku-5-5")).toBe(true);
    expect(canUseModel("FREE", "claude-sonnet-5-5")).toBe(false);
    expect(canUseModel("FREE", "deepseek-reasoner")).toBe(false);
    expect(canUseModel("FREE", "auto")).toBe(true);
  });

  it("gives GO efficient and standard models", () => {
    expect(canUseModel("GO", "claude-sonnet-5-5")).toBe(true);
    expect(canUseModel("GO", "claude-opus-5-5")).toBe(false);
  });

  it("gives PRO frontier models", () => {
    expect(canUseModel("PRO", "claude-opus-5-5")).toBe(true);
  });

  it("unlocks Auto for everyone, Standard from GO and Best from PRO", () => {
    expect(requiredPlanFor("auto")).toBe("FREE");
    expect(requiredPlanFor("standard")).toBe("GO");
    expect(requiredPlanFor("best")).toBe("PRO");
  });

  it("offers an upgrade to FREE and GO only", () => {
    expect(PLAN_IDS.filter(canUpgradePlan)).toEqual(["FREE", "GO"]);
  });

  it("starts every plan on a mode it can use", () => {
    expect(PLAN_IDS.map(defaultModeFor)).toEqual(["auto", "standard", "best", "best"]);
    expect(PLAN_IDS.every((plan) => canUseModel(plan, defaultModeFor(plan)))).toBe(true);
  });

  it("gives MAX every catalog model", () => {
    expect(AVAILABLE_MODELS.every((model) => canUseModel("MAX", model.id))).toBe(true);
  });

  it("names the cheapest plan that unlocks a model", () => {
    expect(requiredPlanFor("gpt-4o-mini")).toBe("FREE");
    expect(requiredPlanFor("claude-sonnet-5-5")).toBe("GO");
    expect(requiredPlanFor("claude-opus-5-5")).toBe("PRO");
  });
});

describe("UpgradePlanRequest", () => {
  it("accepts a listed credit option for the plan", () => {
    expect(UpgradePlanRequest.safeParse({ plan: "GO", creditsUsd: 5 }).success).toBe(true);
    expect(UpgradePlanRequest.safeParse({ plan: "PRO", creditsUsd: 75 }).success).toBe(true);
    expect(UpgradePlanRequest.safeParse({ plan: "MAX", creditsUsd: 450 }).success).toBe(true);
  });

  it("rejects an amount that is not an option for the plan", () => {
    expect(UpgradePlanRequest.safeParse({ plan: "PRO", creditsUsd: 450 }).success).toBe(false);
    expect(UpgradePlanRequest.safeParse({ plan: "FREE", creditsUsd: 0 }).success).toBe(false);
  });
});

describe("isBalanceTooLow", () => {
  it("is true below the smallest build a run can pay for and false at or above it", async () => {
    const { isBalanceTooLow, usdToCredits } = await import("../src");
    expect(isBalanceTooLow(0)).toBe(true);
    expect(isBalanceTooLow(usdToCredits(0.04))).toBe(true);
    expect(isBalanceTooLow(usdToCredits(0.05))).toBe(false);
  });
});

describe("public plans", () => {
  it("keeps PRO on the wire and displays Standard", () => {
    expect(PLAN_IDS.map((id) => PLAN_CATALOG[id].name)).toEqual(["Free", "Go", "Standard", "Max"]);
    expect(PLAN_CATALOG.PRO.name).toBe("Standard");
    expect(UpgradePlanRequest.safeParse({ plan: "PRO", creditsUsd: 50 }).success).toBe(true);
    expect(UpgradePlanRequest.safeParse({ plan: "Standard", creditsUsd: 50 }).success).toBe(false);
  });

  it("pairs USD with rounded INR for monthly and annual comparisons", () => {
    expect(PLAN_IDS.map((id) => PLAN_CATALOG[id].monthly)).toEqual([
      { usd: "0", estimatedInr: "0" },
      { usd: "5", estimatedInr: "462" },
      { usd: "29", estimatedInr: "2678" },
      { usd: "79", estimatedInr: "7294" },
    ]);
    expect(PLAN_CATALOG.FREE.annualPerMonth).toBeNull();
    expect(PLAN_CATALOG.GO.annualPerMonth).toBeNull();
    expect(PLAN_CATALOG.PRO.annualPerMonth).toEqual({ usd: "20", estimatedInr: "1847" });
    expect(PLAN_CATALOG.MAX.annualPerMonth).toEqual({ usd: "45", estimatedInr: "4155" });
  });
});
