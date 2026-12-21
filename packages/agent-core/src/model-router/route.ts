import type { EffortLevel, ModelModeId } from "@repo/contracts";
import { HIGH_COMPLEXITY, LOW_CONFIDENCE, UI_HARD_COMPLEXITY } from "./constants";
import type { ModelStep, RouteInput } from "./types";

const CHEAPER_MODE = { auto: "auto", standard: "auto", best: "standard" } as const satisfies Record<ModelModeId, ModelModeId>;

function isFixedStep(input: RouteInput): boolean {
  return input.profile === "testing" || input.profile === "handoff";
}

function isHard(input: RouteInput): boolean {
  const threshold = input.profile === "ui" ? UI_HARD_COMPLEXITY : HIGH_COMPLEXITY;
  return (input.complexity ?? 0) >= threshold || (input.confidence ?? 1) < LOW_CONFIDENCE;
}

export function modeForEffort(mode: ModelModeId, effort: EffortLevel = "medium"): ModelModeId {
  return effort === "low" ? CHEAPER_MODE[mode] : mode;
}

export function stepFor(input: RouteInput): ModelStep {
  if (isFixedStep(input)) return input.profile;
  if (isHard(input) || input.effort === "high") return "hard";
  if (input.intent === "chat") return "light";
  return input.profile;
}
