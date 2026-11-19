import type { Blueprint } from "@repo/contracts";
import { capabilityFor, riskTierFor, verificationFor } from "../task-policy";
import { draftTasks } from "./drafts";
import { applyModuleBuild } from "./module-build";
import type { DroppedPage, TaskSpec } from "./types";
import { withComposition } from "./with-composition";

export interface CompileOptions {
  readonly isModuleBuild?: boolean;
}

export interface CompiledTasks {
  readonly tasks: TaskSpec[];
  readonly droppedPages: DroppedPage[];
}

export function compileTasksWithReport(blueprint: Blueprint, options: CompileOptions = {}): CompiledTasks {
  const drafts = draftTasks(withComposition(blueprint));
  const { drafts: kept, droppedPages } = options.isModuleBuild ? applyModuleBuild(drafts) : { drafts, droppedPages: [] };
  const tasks = kept.map(({ key, ...draft }) => {
    const riskTier = riskTierFor(draft.type);
    return {
      id: key,
      ...draft,
      riskTier,
      capability: capabilityFor(draft.type),
      verification: verificationFor(riskTier),
    };
  });
  return { tasks, droppedPages };
}

export function compileTasks(blueprint: Blueprint, options: CompileOptions = {}): TaskSpec[] {
  return compileTasksWithReport(blueprint, options).tasks;
}
