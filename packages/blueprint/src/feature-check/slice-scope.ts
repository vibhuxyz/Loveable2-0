import { SOURCE_EXTENSION, UI_DIRS } from "./constants";
import type { SliceScope } from "./types";

const PAGE_FILE = /^src\/app\/(?:(.+)\/)?page\.tsx$/;
const API_GLOB = /^src\/app\/api\/(.+)\/\*\*$/;
const DIR_GLOB = /^(.+)\/\*\*$/;
const API_FILE_PREFIX = "src/app/api/";
const DYNAMIC_SEGMENT = "[";

function routeOf(read: string): string | undefined {
  const match = PAGE_FILE.exec(read);
  if (!match) return undefined;
  const route = `/${match[1] ?? ""}`;
  return route.includes(DYNAMIC_SEGMENT) ? undefined : route;
}

function apiPrefixOf(read: string): string | undefined {
  const match = API_GLOB.exec(read);
  return match?.[1] ? `/api/${match[1]}` : undefined;
}

function uiDirOf(read: string): string | undefined {
  const directory = DIR_GLOB.exec(read)?.[1];
  return directory && UI_DIRS.has(directory) ? directory : undefined;
}

function isUiFile(read: string): boolean {
  return SOURCE_EXTENSION.test(read) && !read.startsWith(API_FILE_PREFIX);
}

function defined<T>(values: readonly (T | undefined)[]): T[] {
  return values.filter((value): value is T => value !== undefined);
}

export function sliceScope(reads: readonly string[]): SliceScope {
  const sorted = [...reads].sort();
  return {
    routes: defined(sorted.map(routeOf)),
    apiPrefixes: defined(sorted.map(apiPrefixOf)),
    uiFiles: sorted.filter(isUiFile),
    uiDirs: defined(sorted.map(uiDirOf)),
  };
}
