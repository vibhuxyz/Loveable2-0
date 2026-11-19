import { APP_DIRECTORY_PREFIX, AUTH_MODULE_GLOB, DROPPED_PAGE_REASON, HOME_PAGE_CONFIG_FILE, MODULE_INSTALL_OWNS, MODULE_KEPT_PAGE_FILES, MODULE_ROUTE_SEGMENTS_BY_TASK_TYPE, MODULE_TASK_ENV_OWNS, MODULE_TASK_TYPES, SCAFFOLD_MODULE_OWNS, THEME_CONFIG_FILE } from "./constants";
import { routeToPageFile } from "../slug";
import type { DroppedPage, TaskDraft } from "../types";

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
  if (draft.type === "seed") return { ...draft, reads: dedupe([...draft.reads, AUTH_MODULE_GLOB]) };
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

function isModuleRoutePath(path: string, segments: ReadonlySet<string>): boolean {
  const segment = firstRouteSegment(path);
  return segment !== undefined && segments.has(segment) && !MODULE_KEPT_PAGE_FILES.has(path);
}

function providedFiles(draft: TaskDraft, segments: ReadonlySet<string>): string[] {
  if (draft.type !== "page") return [];
  return draft.owns.filter((path) => isModuleRoutePath(path, segments));
}

export interface ModuleBuildDrafts {
  readonly drafts: TaskDraft[];
  readonly droppedPages: DroppedPage[];
}

export function applyModuleBuild(drafts: readonly TaskDraft[]): ModuleBuildDrafts {
  const segments = moduleRouteSegments(drafts);
  const kept: TaskDraft[] = [];
  const droppedPages: DroppedPage[] = [];
  for (const draft of drafts) {
    const files = providedFiles(draft, segments);
    if (files.length === 0) kept.push(draft);
    else droppedPages.push({ title: draft.title, files, reason: DROPPED_PAGE_REASON });
  }
  return { drafts: kept.map(withModuleOwnership), droppedPages };
}
