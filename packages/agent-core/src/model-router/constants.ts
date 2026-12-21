import type { ModelStep } from "./types";

export const HIGH_COMPLEXITY = 7;
export const LOW_CONFIDENCE = 0.5;
export const UI_HARD_COMPLEXITY = 5;

export const LOW_COST_FACTOR = 0.5;
export const LOW_ITERATION_FACTOR = 0.6;
export const HIGH_COST_FACTOR = 1.5;
export const HIGH_ITERATION_FACTOR = 1.25;
export const MIN_SCALED_ITERATIONS = 8;

export const MODEL_PINS_ENV_KEY = "MODEL_PINS";
export const MODEL_PINS_ON = "on";

export const STEP_ENV_KEYS = {
  planner: "PLANNER_MODEL",
  light: "LIGHT_TASK_MODEL",
  vision: "VISION_MODEL",
  ui: "UI_AGENT_MODEL",
  auth: "AUTH_AGENT_MODEL",
  integration: "INTEGRATION_AGENT_MODEL",
  data: "DATA_AGENT_MODEL",
  coding: "CODING_AGENT_MODEL",
  testing: "TESTING_AGENT_MODEL",
  handoff: "HANDOFF_AGENT_MODEL",
} as const satisfies Record<Exclude<ModelStep, "hard">, string>;

export const DEFAULT_VISION_MODEL = "gemini-3.7-flash";
