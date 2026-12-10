import type { PlanId } from "@repo/contracts";
import { bestAvailableModel } from "../providers/best-available-model";
import { modelAllowedForPlan } from "../providers/model-for-plan";
import { LIGHT_TASK_ENV_KEY } from "./constants";

export function lightTaskModel(plan?: PlanId, env: NodeJS.Dict<string> = process.env): string {
  const configured = env[LIGHT_TASK_ENV_KEY]?.trim();
  if (configured && configured.length > 0) return configured;
  return plan ? bestAvailableModel(env, modelAllowedForPlan(plan)) : bestAvailableModel(env);
}
