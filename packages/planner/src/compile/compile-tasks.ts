import type { Blueprint } from "@repo/contracts";
import { capabilityFor, riskTierFor, verificationFor } from "../task-policy";
import { draftTasks } from "./drafts";
import { applyModuleBuild } from "./module-build";
import type { TaskSpec } from "./types";
import { withComposition } from "./with-composition";

export interface CompileOptions {
  readonly isModuleBuild?: boolean;
}

export function compileTasks(blueprint: Blueprint, options: CompileOptions = {}): TaskSpec[] {
  const drafts = draftTasks(withComposition(blueprint));
  return (options.isModuleBuild ? applyModuleBuild(drafts) : drafts).map(({ key, ...draft }) => {
    const riskTier = riskTierFor(draft.type);
    return {
      id: key,
      ...draft,
      riskTier,
      capability: capabilityFor(draft.type),
      verification: verificationFor(riskTier),
    };
  });
}
