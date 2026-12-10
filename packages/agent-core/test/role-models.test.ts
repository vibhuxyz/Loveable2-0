import { describe, expect, it } from "bun:test";
import { bestAvailableModel } from "../src/providers/best-available-model";
import { DEFAULT_VISION_MODEL, lightTaskModel, visionModel } from "../src/model-router";

const CHEAP = "openrouter/deepseek/deepseek-v4-flash";
const HAIKU = "openrouter/anthropic/claude-haiku-5.5";

describe("lightTaskModel", () => {
  it("uses LIGHT_TASK_MODEL when set", () => {
    expect(lightTaskModel(undefined, { LIGHT_TASK_MODEL: CHEAP })).toBe(CHEAP);
    expect(lightTaskModel("FREE", { LIGHT_TASK_MODEL: ` ${CHEAP} ` })).toBe(CHEAP);
  });

  it("falls back to the best available model when unset or blank", () => {
    const env = { GEMINI_API_KEY: "gem-test", LIGHT_TASK_MODEL: "  " };
    expect(lightTaskModel(undefined, env)).toBe(bestAvailableModel(env));
  });
});

describe("visionModel", () => {
  it("uses VISION_MODEL when set", () => {
    expect(visionModel({ VISION_MODEL: HAIKU })).toBe(HAIKU);
  });

  it("keeps the previous default when unset", () => {
    expect(visionModel({})).toBe(DEFAULT_VISION_MODEL);
    expect(DEFAULT_VISION_MODEL).toBe("gemini-3.7-flash");
  });
});
