import type { Blueprint, TaskType } from "@repo/contracts";
import { AUTH_FEATURE, CONTRACTS_GLOB, PACKAGE_MANIFEST } from "./constants";
import type { TaskDraft } from "./types";

const CONTRACT_KEY = "contract";
const CONTRACT_READER_TYPES: ReadonlySet<TaskType> = new Set(["api", "auth", "page", "component", "app-shell", "responsive"]);

function needsContracts(blueprint: Blueprint): boolean {
  return blueprint.entities.length > 0 || blueprint.features.includes(AUTH_FEATURE);
}

function contractDraft(): TaskDraft {
  return {
    key: CONTRACT_KEY,
    type: "contract",
    title: "API contracts and typed clients",
    owns: [CONTRACTS_GLOB],
    reads: [PACKAGE_MANIFEST],
  };
}

function withContractRead(draft: TaskDraft): TaskDraft {
  if (!CONTRACT_READER_TYPES.has(draft.type) || draft.reads.includes(CONTRACTS_GLOB)) return draft;
  return { ...draft, reads: [...draft.reads, CONTRACTS_GLOB] };
}

export function withContracts(blueprint: Blueprint, drafts: readonly TaskDraft[]): TaskDraft[] {
  if (!needsContracts(blueprint)) return [...drafts];
  const [first, ...rest] = drafts.map(withContractRead);
  return first ? [first, contractDraft(), ...rest] : [contractDraft()];
}
