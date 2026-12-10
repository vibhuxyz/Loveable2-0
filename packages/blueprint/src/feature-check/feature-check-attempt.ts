import type { Runtime } from "@repo/agent-core";
import type { EffortLevel } from "@repo/contracts";
import type { FencedAttemptInput, GeneratedAttempt } from "orchestrator";
import type { TaskDetail } from "../load-task-detail";
import { withAttemptAllowance, type RunWallet } from "../run-wallet";
import { taskBudget } from "../task-run";
import { runFeatureCheckAttempt } from "./run-feature-check";
import type { FeatureCheckHandler } from "./types";

const FIRST_ATTEMPT = 1;
const FEATURE_CHECK_TYPE = "feature-check";

export function isFeatureCheckType(type: string): boolean {
  return type.toLowerCase().replaceAll("_", "-") === FEATURE_CHECK_TYPE;
}

export interface FeatureCheckContext {
  readonly runtime: Runtime;
  readonly wallet?: RunWallet;
  readonly effort?: EffortLevel;
  readonly handler?: FeatureCheckHandler;
}

export function featureCheckAttempt(task: TaskDetail, context: FeatureCheckContext, input: FencedAttemptInput): Promise<GeneratedAttempt> {
  return withAttemptAllowance(context.wallet, (ceilingUsd) =>
    runFeatureCheckAttempt(task, context.runtime, {
      ...(context.handler ? { handler: context.handler } : {}),
      allowRepair: input.attemptNumber === FIRST_ATTEMPT,
      budget: taskBudget(Date.now(), context.effort, ceilingUsd),
      signal: input.signal,
      fence: input.fence,
    }),
  );
}
