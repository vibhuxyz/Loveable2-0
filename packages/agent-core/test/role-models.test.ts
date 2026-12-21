import { describe, expect, it } from "bun:test";
import { DEFAULT_VISION_MODEL, MODEL_LINEUPS, lightTaskModel, plannerModel, visionModel } from "../src/model-router";

const KEYS = { OPENROUTER_API_KEY: "or-test", GEMINI_API_KEY: "gem-test" };
const PIN = "openrouter/particle-ai/particle-1";

describe("plannerModel", () => {
  it("gives each plan the planner of its own mode", () => {
    expect(plannerModel({ plan: "FREE", env: KEYS })).toBe(MODEL_LINEUPS.auto.planner);
    expect(plannerModel({ plan: "GO", env: KEYS })).toBe(MODEL_LINEUPS.standard.planner);
    expect(plannerModel({ plan: "PRO", env: KEYS })).toBe(MODEL_LINEUPS.best.planner);
    expect(plannerModel({ plan: "MAX", env: KEYS })).toBe(MODEL_LINEUPS.best.planner);
  });

  it("follows a cheaper mode the session picked", () => {
    expect(plannerModel({ plan: "MAX", sessionModel: "auto", env: KEYS })).toBe(MODEL_LINEUPS.auto.planner);
  });

  it("ignores a mode the plan does not include", () => {
    expect(plannerModel({ plan: "FREE", sessionModel: "best", env: KEYS })).toBe(MODEL_LINEUPS.auto.planner);
  });

  it("ignores PLANNER_MODEL unless pins are on", () => {
    expect(plannerModel({ plan: "FREE", env: { ...KEYS, PLANNER_MODEL: PIN } })).toBe(MODEL_LINEUPS.auto.planner);
    expect(plannerModel({ plan: "FREE", env: { ...KEYS, PLANNER_MODEL: ` ${PIN} `, MODEL_PINS: "on" } })).toBe(PIN);
  });

  it("stays inside the plan without an OpenRouter key", () => {
    expect(plannerModel({ plan: "FREE", env: { GEMINI_API_KEY: "gem-test" } })).toBe("gemini-3.7-flash");
  });
});

describe("lightTaskModel and visionModel", () => {
  it("default to the free lineup when no plan is known", () => {
    expect(lightTaskModel({ env: KEYS })).toBe(MODEL_LINEUPS.auto.light);
    expect(visionModel({ env: KEYS })).toBe(MODEL_LINEUPS.auto.vision);
  });

  it("keeps an image-capable default without an OpenRouter key", () => {
    expect(visionModel({ env: {} })).toBe(DEFAULT_VISION_MODEL);
  });
});
