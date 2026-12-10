export const ROUTE_DIRS = ["app", "pages"] as const;
export const SOURCE_DIR = "src";

export type RouteDir = (typeof ROUTE_DIRS)[number];

const ROUTE_DIR_SET: ReadonlySet<string> = new Set(ROUTE_DIRS);

function normalize(path: string): string {
  return path.replaceAll("\\", "/").replace(/^(?:\.\/)+/, "").replace(/^\/+/, "");
}

export function rootRouteDirOf(path: string): RouteDir | undefined {
  const top = normalize(path).split("/")[0] ?? "";
  return ROUTE_DIR_SET.has(top) ? (top as RouteDir) : undefined;
}

export function isShadowingRouteRootPath(path: string, sourceRouteDirs: readonly string[]): boolean {
  return sourceRouteDirs.length > 0 && rootRouteDirOf(path) !== undefined;
}

export function shadowingRouteRootMessage(path: string): string {
  const dir = rootRouteDirOf(path) ?? "app";
  return `Denied: ${path} would create a root ${dir}/ folder next to src/app. Next.js would route from the root folder and every page would return 404. Put source files under src/ instead.`;
}
