import { describe, expect, it } from "bun:test";
import { MODEL_MODES, MODEL_MODE_IDS, PLAN_IDS, canUseModel, defaultModeFor } from "@repo/contracts";
import { MODEL_LINEUPS, resolveRunModel, scaleBudget, specialistModel } from "../src/model-router";
import { fallbackModels } from "../src/providers/model-for-plan";
import { supportsVision } from "../src/providers/openai";
import { priceFor } from "../src/providers/pricing";

const KEYS = { OPENROUTER_API_KEY: "x", GEMINI_API_KEY: "x" };
const UNLISTED = "openrouter/some-lab/unlisted-model";

describe("MODEL_LINEUPS", () => {
  it("builds only with models the plan of that mode may use", () => {
    for (const plan of PLAN_IDS) {
      const { planner: _planner, ...buildSteps } = MODEL_LINEUPS[defaultModeFor(plan)];
      for (const model of Object.values(buildSteps)) expect(canUseModel(plan, model)).toBe(true);
    }
  });

  it("plans free apps on a stronger model than it builds them with", () => {
    expect(MODEL_LINEUPS.auto.planner).toBe("openrouter/deepseek/deepseek-v4-pro");
    expect(resolveRunModel({ sessionModel: "auto", plan: "FREE", profile: "ui", complexity: 9, env: KEYS })).toBe(MODEL_LINEUPS.auto.hard);
    expect(canUseModel("FREE", MODEL_LINEUPS.auto.hard)).toBe(true);
  });

  it("splits every mode across several models", () => {
    for (const mode of MODEL_MODE_IDS) expect(new Set(Object.values(MODEL_LINEUPS[mode])).size).toBeGreaterThanOrEqual(4);
  });

  it("prices every model and reads images on the vision step", () => {
    for (const mode of MODEL_MODE_IDS) {
      for (const model of Object.values(MODEL_LINEUPS[mode])) expect(priceFor(model)).not.toEqual(priceFor(UNLISTED));
      expect(supportsVision(MODEL_LINEUPS[mode].vision)).toBe(true);
    }
  });
});

describe("resolveRunModel", () => {
  const ui = { profile: "ui", env: KEYS } as const;

  it("gives each mode its own UI model", () => {
    expect(resolveRunModel({ ...ui, sessionModel: "auto", plan: "MAX" })).toBe(MODEL_LINEUPS.auto.ui);
    expect(resolveRunModel({ ...ui, sessionModel: "standard", plan: "MAX" })).toBe(MODEL_LINEUPS.standard.ui);
    expect(resolveRunModel({ ...ui, sessionModel: "best", plan: "MAX" })).toBe(MODEL_LINEUPS.best.ui);
  });

  it("drops a mode the plan does not include to the plan's own mode", () => {
    expect(resolveRunModel({ ...ui, sessionModel: "best", plan: "FREE" })).toBe(MODEL_LINEUPS.auto.ui);
    expect(resolveRunModel({ ...ui, sessionModel: "best", plan: "GO" })).toBe(MODEL_LINEUPS.standard.ui);
  });

  it("keeps a concrete session model the plan allows and has a key for", () => {
    const env = { ...KEYS, ANTHROPIC_API_KEY: "x" };
    expect(resolveRunModel({ ...ui, env, sessionModel: "claude-haiku-5-5", plan: "FREE" })).toBe("claude-haiku-5-5");
  });

  it("swaps a session model with no key for a reachable one of the same tier", () => {
    const env = { OPENROUTER_API_KEY: "x" };
    const model = resolveRunModel({ ...ui, env, sessionModel: "gpt-5.4-mini", plan: "FREE" });
    expect(model).toBe("openrouter/minimax/minimax-m3.1-flash");
  });

  it("uses the strongest model of the mode for hard or high-effort work", () => {
    const standard = { ...ui, sessionModel: "standard", plan: "GO" } as const;
    expect(resolveRunModel({ ...standard, complexity: 5 })).toBe(MODEL_LINEUPS.standard.hard);
    expect(resolveRunModel({ ...standard, confidence: 0.4 })).toBe(MODEL_LINEUPS.standard.hard);
    expect(resolveRunModel({ ...standard, effort: "high" })).toBe(MODEL_LINEUPS.standard.hard);
  });

  it("uses the light model for chat and the cheaper mode for low effort", () => {
    const best = { sessionModel: "best", plan: "PRO", profile: "coding", env: KEYS } as const;
    expect(resolveRunModel({ ...best, intent: "chat" })).toBe(MODEL_LINEUPS.best.light);
    expect(resolveRunModel({ ...best, effort: "low" })).toBe(MODEL_LINEUPS.standard.coding);
  });

  it("applies a pin only when pins are on", () => {
    const pinned = { ...KEYS, UI_AGENT_MODEL: "gpt-4o-mini" };
    expect(resolveRunModel({ ...ui, sessionModel: "auto", plan: "FREE", env: pinned })).toBe(MODEL_LINEUPS.auto.ui);
    expect(resolveRunModel({ ...ui, sessionModel: "auto", plan: "FREE", env: { ...pinned, MODEL_PINS: "on" } })).toBe("gpt-4o-mini");
  });
});

describe("specialistModel", () => {
  it("uses the mode's testing model at any effort and for a concrete session model", () => {
    const testing = { plan: "PRO", profile: "testing", env: KEYS } as const;
    expect(specialistModel({ ...testing, sessionModel: "best", effort: "high" })).toBe(MODEL_LINEUPS.best.testing);
    expect(specialistModel({ ...testing, sessionModel: "claude-opus-5-5" })).toBe(MODEL_LINEUPS.best.testing);
  });
});

describe("fallbackModels", () => {
  it("never falls back to a stronger category than the model it replaces", () => {
    const models = fallbackModels("MAX", MODEL_LINEUPS.auto.ui, KEYS);
    expect(models.length).toBeGreaterThan(0);
    expect(models).not.toContain(MODEL_LINEUPS.auto.ui);
    expect(models.every((model) => canUseModel("FREE", model))).toBe(true);
  });
});

describe("MODEL_MODES", () => {
  it("names the three modes", () => {
    expect(MODEL_MODE_IDS.map((mode) => MODEL_MODES[mode].name)).toEqual(["Auto", "Standard", "Best"]);
  });
});

describe("scaleBudget", () => {
  it("tightens low effort and raises high effort", () => {
    const base = { maxCostUsd: 2, maxIterations: 60 };
    expect(scaleBudget(base, "low")).toEqual({ maxCostUsd: 1, maxIterations: 36 });
    expect(scaleBudget(base, "high")).toEqual({ maxCostUsd: 3, maxIterations: 75 });
    expect(scaleBudget(base, "medium")).toEqual(base);
  });
});
