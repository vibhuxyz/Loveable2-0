import { MODEL_CATEGORIES, canUseModel, modelCategory, type PlanId } from "@repo/contracts";
import {
  bestAvailableModel,
  bestAvailableModelForCategory,
  bestAvailableModels,
  hasKeyFor,
} from "./best-available-model";

type Env = NodeJS.Dict<string>;

export function modelAllowedForPlan(plan: PlanId): (modelId: string) => boolean {
  return (modelId) => canUseModel(plan, modelId);
}

function categoryRank(modelId: string): number {
  return MODEL_CATEGORIES.indexOf(modelCategory({ id: modelId }));
}

export function fallbackModels(plan: PlanId, primary: string, env: Env = process.env): string[] {
  const isAllowed = (modelId: string) => canUseModel(plan, modelId) && categoryRank(modelId) >= categoryRank(primary);
  return bestAvailableModels(env, isAllowed).filter((modelId) => modelId !== primary);
}

export function resolveModelForPlan(plan: PlanId, requestedModel: string, env: Env = process.env): string {
  const isAllowed = modelAllowedForPlan(plan);
  if (isAllowed(requestedModel) && hasKeyFor(requestedModel, env)) return requestedModel;
  const category = modelCategory({ id: requestedModel });
  return bestAvailableModelForCategory(category, env, isAllowed) ?? bestAvailableModel(env, isAllowed);
}
