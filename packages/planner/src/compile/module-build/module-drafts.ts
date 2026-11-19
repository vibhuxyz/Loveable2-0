import { APP_DIRECTORY_PREFIX, HOME_PAGE_CONFIG_FILE, MODULE_INSTALL_OWNS, MODULE_ROUTE_SEGMENTS_BY_TASK_TYPE, MODULE_TASK_ENV_OWNS, MODULE_TASK_TYPES, SCAFFOLD_MODULE_OWNS, THEME_CONFIG_FILE } from "./constants";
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

function firstRouteSegment(path: string): string | undefined {
  if (!path.startsWith(APP_DIRECTORY_PREFIX)) return undefined;
  return path.slice(APP_DIRECTORY_PREFIX.length).split("/")[0];
}

function moduleRouteSegments(drafts: readonly TaskDraft[]): ReadonlySet<string> {
  const installed = new Set(drafts.map((draft) => draft.type));
  return new Set(Object.entries(MODULE_ROUTE_SEGMENTS_BY_TASK_TYPE).flatMap(([type, segments]) => (installed.has(type as TaskDraft["type"]) ? segments : [])));
}

function isProvidedByModule(draft: TaskDraft, segments: ReadonlySet<string>): boolean {
  if (draft.type !== "page") return false;
  return draft.owns.some((path) => {
    const segment = firstRouteSegment(path);
    return segment !== undefined && segments.has(segment);
  });
}

export function applyModuleBuild(drafts: readonly TaskDraft[]): TaskDraft[] {
  const segments = moduleRouteSegments(drafts);
  return drafts.filter((draft) => !isProvidedByModule(draft, segments)).map(withModuleOwnership);
}
