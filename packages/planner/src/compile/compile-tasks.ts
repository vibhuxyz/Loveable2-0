import type { Blueprint } from "@repo/contracts";
import { applyFeatureSlices, type SliceDraft } from "../feature-slices";
import { capabilityFor, riskTierFor, verificationFor } from "../task-policy";
import { draftTasks } from "./drafts";
import { applyModuleBuild } from "./module-build";
import { routeToSlug, toSlug } from "./slug";
import type { DroppedPage, TaskSpec } from "./types";
import { withComposition } from "./with-composition";

export interface CompileOptions {
  readonly isModuleBuild?: boolean;
  readonly isFeatureBuild?: boolean;
}

const SLICE_KEYS = {
  page: (route: string) => `page-${routeToSlug(route)}`,
  api: (entityName: string) => `api-${toSlug(entityName)}`,
};

function sliced(blueprint: Blueprint, drafts: readonly SliceDraft[], options: CompileOptions): readonly SliceDraft[] {
  if (!options.isFeatureBuild || options.isModuleBuild) return drafts;
  return applyFeatureSlices(blueprint, drafts, SLICE_KEYS).drafts;
}

function toSpec({ key, ...draft }: SliceDraft): TaskSpec {
  const riskTier = riskTierFor(draft.type);
  return {
    id: key,
    type: draft.type,
    title: draft.title,
    owns: [...draft.owns],
    reads: [...draft.reads],
    riskTier,
    capability: capabilityFor(draft.type),
    verification: verificationFor(riskTier),
    ...(draft.featureId ? { featureId: draft.featureId } : {}),
  };
}

export interface CompiledTasks {
  readonly tasks: TaskSpec[];
  readonly droppedPages: DroppedPage[];
}

export function compileTasksWithReport(blueprint: Blueprint, options: CompileOptions = {}): CompiledTasks {
  const composed = withComposition(blueprint);
  const drafts = draftTasks(composed);
  const { drafts: kept, droppedPages } = options.isModuleBuild ? applyModuleBuild(drafts) : { drafts, droppedPages: [] };
  const tasks = sliced(composed, kept, options).map(toSpec);
  return { tasks, droppedPages };
}

export function compileTasks(blueprint: Blueprint, options: CompileOptions = {}): TaskSpec[] {
  return compileTasksWithReport(blueprint, options).tasks;
}
