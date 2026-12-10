import type { VerificationError } from "@repo/contracts";

export interface RouteDirs {
  readonly root: readonly string[];
  readonly source: readonly string[];
}

export function shadowingRouteDirs(dirs: RouteDirs): readonly string[] {
  if (dirs.source.length === 0) return [];
  return [...dirs.root].sort();
}

export function shadowedRouteError(shadowing: readonly string[], source: readonly string[]): VerificationError {
  const top = shadowing.map((dir) => `${dir}/`).join(" and ");
  const inner = [...source].sort().map((dir) => `src/${dir}`).join(" and ");
  return {
    file: shadowing[0] ?? "app",
    message: `The project root has ${top} next to ${inner}. Next.js routes from the root folder and ignores ${inner}, so every page returns 404. Move any source files from the root ${top} into src/ and delete the root folder.`,
  };
}
