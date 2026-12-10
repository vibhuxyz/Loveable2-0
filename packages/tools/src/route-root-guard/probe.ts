import type { Runtime } from "@repo/agent-core";
import { ROUTE_DIRS, SOURCE_DIR, type RouteDir } from "@repo/contracts";

const PROBE_TIMEOUT_MS = 10_000;

export interface RouteDirs {
  readonly root: readonly RouteDir[];
  readonly source: readonly RouteDir[];
}

export async function probeRouteDirs(runtime: Runtime): Promise<RouteDirs> {
  const candidates = [...ROUTE_DIRS, ...ROUTE_DIRS.map((dir) => `${SOURCE_DIR}/${dir}`)];
  const listed = await runtime.exec(["ls", "-d", ...candidates], { timeoutMs: PROBE_TIMEOUT_MS });
  const present = new Set(listed.stdout.split("\n").map((line) => line.trim()).filter((line) => line.length > 0));
  return {
    root: ROUTE_DIRS.filter((dir) => present.has(dir)),
    source: ROUTE_DIRS.filter((dir) => present.has(`${SOURCE_DIR}/${dir}`)),
  };
}
