import { canUseModel, defaultModeFor, modelCategory, modelModeOf, type ModelModeId, type PlanId } from "@repo/contracts";
import { hasKeyFor } from "../providers/best-available-model";
import { DEFAULT_VISION_MODEL, MODEL_PINS_ENV_KEY, MODEL_PINS_ON, STEP_ENV_KEYS } from "./constants";
import { MODEL_LINEUPS } from "./lineups";
import { modelForTier } from "./model-for-tier";
import type { ModelStep, StepOptions } from "./types";

type Env = NodeJS.Dict<string>;

export function pinnedModel(step: ModelStep, env: Env): string | undefined {
  if (step === "hard") return undefined;
  if (env[MODEL_PINS_ENV_KEY]?.trim() !== MODEL_PINS_ON) return undefined;
  return env[STEP_ENV_KEYS[step]]?.trim() || undefined;
}

export function modeFor(plan: PlanId, sessionModel?: string): ModelModeId {
  const requested = sessionModel === undefined ? undefined : modelModeOf(sessionModel);
  return requested && canUseModel(plan, requested) ? requested : defaultModeFor(plan);
}

export function modelForStep(step: ModelStep, mode: ModelModeId, plan: PlanId, env: Env = process.env): string {
  const pinned = pinnedModel(step, env);
  if (pinned) return pinned;
  const model = MODEL_LINEUPS[mode][step];
  if (hasKeyFor(model, env)) return model;
  if (step === "vision") return DEFAULT_VISION_MODEL;
  return modelForTier(modelCategory({ id: model }), plan, env);
}

function modelForSessionStep(step: ModelStep, options: StepOptions): string {
  const plan = options.plan ?? "FREE";
  return modelForStep(step, modeFor(plan, options.sessionModel), plan, options.env);
}

export function plannerModel(options: StepOptions): string {
  return modelForSessionStep("planner", options);
}

export function lightTaskModel(options: StepOptions = {}): string {
  return modelForSessionStep("light", options);
}

export function visionModel(options: StepOptions = {}): string {
  return modelForSessionStep("vision", options);
}
