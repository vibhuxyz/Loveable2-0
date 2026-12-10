import type { Runtime } from "@repo/agent-core";
import { isShadowingRouteRootPath, shadowingRouteRootMessage, type RouteDir } from "@repo/contracts";
import { probeRouteDirs } from "./probe";

const REMOVE_TIMEOUT_MS = 30_000;

export async function assertNotShadowingRouteRoot(path: string, runtime: Runtime): Promise<void> {
  const dirs = await probeRouteDirs(runtime);
  if (isShadowingRouteRootPath(path, dirs.source)) throw new Error(shadowingRouteRootMessage(path));
}

function createdRoots(before: readonly RouteDir[], after: readonly RouteDir[]): RouteDir[] {
  const existed = new Set(before);
  return after.filter((dir) => !existed.has(dir));
}

export async function withRouteRootGuard<T>(runtime: Runtime, run: () => Promise<T>): Promise<T> {
  const before = await probeRouteDirs(runtime);
  const result = await run();
  const after = await probeRouteDirs(runtime);
  const created = after.source.length > 0 ? createdRoots(before.root, after.root) : [];
  if (created.length === 0) return result;
  const removed = await runtime.exec(["rm", "-rf", ...created], { timeoutMs: REMOVE_TIMEOUT_MS });
  const folders = created.map((dir) => `${dir}/`).join(" and ");
  if (removed.exitCode !== 0) {
    throw new Error(`The command created a root ${folders} next to src/, and removing it failed: ${removed.stderr.trim()}. Delete it before continuing.`);
  }
  throw new Error(`The command created a root ${folders} next to src/. Next.js would route from it and every page would return 404, so it was removed. Put source files under src/ instead.`);
}
