import type { EffortLevel, PlanId } from "@repo/contracts";

export type AutoProfile = "ui" | "auth" | "integration" | "data" | "coding" | "testing" | "handoff";
export type ModelStep = AutoProfile | "planner" | "hard" | "light" | "vision";

type Env = NodeJS.Dict<string>;

export interface StepOptions {
  readonly plan?: PlanId;
  readonly sessionModel?: string;
  readonly env?: Env;
}

export interface RouteInput {
  readonly profile: AutoProfile;
  readonly complexity?: number;
  readonly intent?: string;
  readonly confidence?: number;
  readonly effort?: EffortLevel;
}

export interface ResolveRunModelInput extends RouteInput {
  readonly sessionModel: string;
  readonly plan: PlanId;
  readonly env?: Env;
}

export interface BudgetScale {
  readonly maxCostUsd: number;
  readonly maxIterations: number;
}
