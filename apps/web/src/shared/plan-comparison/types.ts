import type { PlanId, UpgradePlanRequest } from "@repo/contracts";

export type PlanActions =
  | { kind: "landing"; onStart: () => void }
  | { kind: "upgrade"; currentPlan: PlanId; isPending: boolean; onSelect: (request: UpgradePlanRequest) => void };
