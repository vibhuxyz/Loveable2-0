import { HOME_PAGE_CONFIG_FILE, MODULE_INSTALL_OWNS, MODULE_TASK_ENV_OWNS, MODULE_TASK_TYPES, SCAFFOLD_MODULE_OWNS, THEME_CONFIG_FILE } from "./constants";
import { routeToPageFile } from "../slug";
import type { TaskDraft } from "../types";

const HOME_ROUTE = "/";

function dedupe(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function isHomePageDraft(draft: TaskDraft): boolean {
  return draft.type === "page" && draft.owns.includes(routeToPageFile(HOME_ROUTE));
}

function withModuleOwnership(draft: TaskDraft): TaskDraft {
  if (draft.type === "scaffold") return { ...draft, owns: dedupe([...draft.owns, ...SCAFFOLD_MODULE_OWNS]) };
  if (MODULE_TASK_TYPES.has(draft.type)) {
    const owns = [...MODULE_INSTALL_OWNS, ...(MODULE_TASK_ENV_OWNS[draft.type] ?? [])];
    return { ...draft, owns: dedupe(owns), reads: dedupe([...draft.reads, THEME_CONFIG_FILE]) };
  }
  if (isHomePageDraft(draft)) {
    return { ...draft, owns: [HOME_PAGE_CONFIG_FILE], reads: dedupe([...draft.reads, THEME_CONFIG_FILE]) };
  }
  return draft;
}

export function applyModuleBuild(drafts: readonly TaskDraft[]): TaskDraft[] {
  return drafts.map(withModuleOwnership);
}
