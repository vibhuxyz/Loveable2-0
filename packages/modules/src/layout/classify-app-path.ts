import {
  APP_CONFIG_FILE,
  CONFIG_FILE,
  COMPONENTS_DIR,
  CORE_DIR,
  EXTEND_FILE,
  MODULES_DIR,
  PAGES_DIR,
  PAGE_FILE_SUFFIX,
  SECTIONS_DIR,
  SOURCE_DIR,
  THEME_CONFIG_FILE,
} from "./constants";
import type { AppPathLayer } from "./types";

const BACKSLASH = /\\/;
const DOT_SEGMENTS = new Set(["", ".", ".."]);
const MODULE_PATH_MIN_SEGMENTS = 4;
const SHALLOW_PATH_SEGMENTS = 2;
const PAGE_PATH_SEGMENTS = 3;
const SECTION_PATH_MIN_SEGMENTS = 4;

function findInvalidReason(path: string): string | undefined {
  if (path.length === 0) return "is empty";
  if (path.includes("\0")) return "contains a null byte";
  if (BACKSLASH.test(path)) return "contains a backslash";
  if (path.startsWith("/")) return "is absolute";
  if (path.split("/").some((segment) => DOT_SEGMENTS.has(segment))) {
    return "has an empty, '.' or '..' segment";
  }
  return undefined;
}

function classifyModulePath(segments: readonly string[]): AppPathLayer {
  const [, , moduleId, leaf] = segments;
  if (!moduleId || !leaf || segments.length < MODULE_PATH_MIN_SEGMENTS) return { layer: "other" };
  if (leaf === CORE_DIR) return { layer: "module-core", moduleId };
  const isDirectChild = segments.length === MODULE_PATH_MIN_SEGMENTS;
  if (isDirectChild && leaf === CONFIG_FILE) return { layer: "module-config", moduleId };
  if (isDirectChild && leaf === EXTEND_FILE) return { layer: "module-extend", moduleId };
  return { layer: "other" };
}

function classifyPagePath(segments: readonly string[]): AppPathLayer {
  const fileName = segments[2];
  if (segments.length !== PAGE_PATH_SEGMENTS || !fileName?.endsWith(PAGE_FILE_SUFFIX)) {
    return { layer: "other" };
  }
  const pageName = fileName.slice(0, -PAGE_FILE_SUFFIX.length);
  return pageName ? { layer: "page-config", pageName } : { layer: "other" };
}

export function classifyAppPath(path: string): AppPathLayer {
  const reason = findInvalidReason(path);
  if (reason) return { layer: "invalid", reason };
  const segments = path.split("/").map((segment) => segment.toLowerCase());
  const [root, area, name, sectionId] = segments;
  if (root !== SOURCE_DIR || !area) return { layer: "other" };
  if (segments.length === SHALLOW_PATH_SEGMENTS) {
    if (area === APP_CONFIG_FILE) return { layer: "app-config" };
    if (area === THEME_CONFIG_FILE) return { layer: "theme-config" };
    return { layer: "other" };
  }
  const isSectionsRoot = area === COMPONENTS_DIR && name === SECTIONS_DIR;
  if (isSectionsRoot && sectionId && segments.length >= SECTION_PATH_MIN_SEGMENTS) {
    return { layer: "section", sectionId };
  }
  if (area === MODULES_DIR) return classifyModulePath(segments);
  if (area === PAGES_DIR) return classifyPagePath(segments);
  return { layer: "other" };
}
