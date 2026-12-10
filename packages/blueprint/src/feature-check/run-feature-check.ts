import type { Budget, Runtime } from "@repo/agent-core";
import type { WriteFence } from "@repo/planner";
import type { GeneratedAttempt } from "orchestrator";
import type { TaskDetail } from "../load-task-detail";
import { fenceTaskTools } from "../task-run";
import { mismatchLine } from "./check-contract";
import { CHECK_TITLE_PREFIX, FEATURE_RESOURCE_PREFIX } from "./constants";
import { contractMismatches } from "./contract-mismatches";
import { sliceScope } from "./slice-scope";
import type { ContractMismatch, FeatureCheckHandler, FeatureCheckVerdict } from "./types";

export interface FeatureCheckAttemptOptions {
  readonly handler?: FeatureCheckHandler;
  readonly allowRepair: boolean;
  readonly budget: Budget;
  readonly signal: AbortSignal;
  readonly fence: WriteFence;
}

function featureIdOf(owns: readonly string[]): string | undefined {
  return owns.find((owned) => owned.startsWith(FEATURE_RESOURCE_PREFIX))?.slice(FEATURE_RESOURCE_PREFIX.length);
}

function labelOf(title: string): string {
  return title.startsWith(CHECK_TITLE_PREFIX) ? title.slice(CHECK_TITLE_PREFIX.length) : title;
}

function contractOnlyVerdict(mismatches: readonly ContractMismatch[]): FeatureCheckVerdict {
  if (mismatches.length === 0) return { kind: "passed", costCredits: 0 };
  return { kind: "failed", problems: mismatches.map(mismatchLine), costCredits: 0 };
}

function attemptOf(label: string, verdict: FeatureCheckVerdict): GeneratedAttempt {
  if (verdict.kind !== "failed") return { kind: "completed", costCredits: verdict.costCredits };
  const problems = verdict.problems.map((problem) => `- ${problem}`).join("\n");
  return { kind: "failed", costCredits: verdict.costCredits, error: `${label} does not match its API contract:\n${problems}` };
}

export async function runFeatureCheckAttempt(task: TaskDetail, runtime: Runtime, options: FeatureCheckAttemptOptions): Promise<GeneratedAttempt> {
  const featureId = featureIdOf(task.owns);
  if (!featureId) return { kind: "failed", costCredits: 0, error: `Feature check "${task.title}" owns no feature resource` };
  const label = labelOf(task.title);
  const scope = sliceScope(task.reads);
  const recheckContract = () => contractMismatches(task, runtime, scope);
  const mismatches = await recheckContract();
  if (!options.handler) return attemptOf(label, contractOnlyVerdict(mismatches));
  const verdict = await options.handler({
    featureId,
    label,
    routes: scope.routes,
    mismatches,
    recheckContract,
    allowRepair: options.allowRepair,
    budget: options.budget,
    signal: options.signal,
    fenceTools: (tools) => fenceTaskTools(tools, options.fence),
  });
  return attemptOf(label, verdict);
}
