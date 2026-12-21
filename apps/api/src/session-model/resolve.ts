import { defaultModeFor, type PlanId } from "@repo/contracts";

export interface ResolveNewSessionModelInput {
  lastUsedModel: string | null;
  plan: PlanId;
  isUsable: (model: string) => boolean;
}

export function resolveNewSessionModel({ lastUsedModel, plan, isUsable }: ResolveNewSessionModelInput): string {
  return lastUsedModel && isUsable(lastUsedModel) ? lastUsedModel : defaultModeFor(plan);
}
