import { MODEL_CATEGORIES, canUseModel, modelCategory, type PlanId } from "@repo/contracts";
import { bestAvailableModel, bestAvailableModels } from "./best-available-model";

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

export function resolveModelForPlan(plan: PlanId, requestedModel: string): string {
  return canUseModel(plan, requestedModel) ? requestedModel : bestAvailableModel(process.env, modelAllowedForPlan(plan));
}
