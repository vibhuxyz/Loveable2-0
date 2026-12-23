import { isModelMode } from "@repo/contracts";
import { resolveModelForPlan } from "../providers/model-for-plan";
import { modeForEffort, stepFor } from "./route";
import { modeFor, modelForStep, pinnedModel } from "./step-model";
import type { ResolveRunModelInput } from "./types";

function modelInMode(input: ResolveRunModelInput): string {
  const mode = modeForEffort(modeFor(input.plan, input.sessionModel), input.effort);
  return modelForStep(stepFor(input), mode, input.plan, input.env);
}

export function resolveRunModel(input: ResolveRunModelInput): string {
  const pinned = pinnedModel(input.profile, input.env ?? process.env);
  if (pinned) return pinned;
  if (!isModelMode(input.sessionModel)) return resolveModelForPlan(input.plan, input.sessionModel, input.env);
  return modelInMode(input);
}

export function specialistModel(input: ResolveRunModelInput & { readonly profile: "testing" | "handoff" }): string {
  return modelInMode(input);
}
