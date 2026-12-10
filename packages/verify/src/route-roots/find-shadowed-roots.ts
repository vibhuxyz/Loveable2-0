import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { VerificationError } from "@repo/contracts";
import { NEXT_CONFIG_FILES, ROUTE_DIRS, SOURCE_DIR } from "./constants";
import { shadowedRouteError, shadowingRouteDirs } from "./shadowed-roots";

function isDirectory(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}

function isNextProject(cwd: string): boolean {
  return NEXT_CONFIG_FILES.some((file) => existsSync(join(cwd, file)));
}

export function findShadowedRouteRoots(cwd: string): VerificationError | undefined {
  if (!isNextProject(cwd)) return undefined;
  const root = ROUTE_DIRS.filter((dir) => isDirectory(join(cwd, dir)));
  const source = ROUTE_DIRS.filter((dir) => isDirectory(join(cwd, SOURCE_DIR, dir)));
  const shadowing = shadowingRouteDirs({ root, source });
  return shadowing.length > 0 ? shadowedRouteError(shadowing, source) : undefined;
}
