import type { VerificationResult } from "@repo/contracts";
import { parseBuildErrors } from "../build-output";
import { findShadowedRouteRoots } from "../route-roots";
import { findSourceViolations } from "../source-scan";
import { BUILD_TIMEOUT_MS } from "./constants";
import { hasScript } from "./has-script";
import { runCommand } from "./run-command";
import { toCheckResult } from "./to-result";

export async function runBuild(cwd: string, signal?: AbortSignal): Promise<VerificationResult> {
  const shadowed = findShadowedRouteRoots(cwd);
  if (shadowed) return { ok: false, check: "build", errors: [shadowed] };
  const violations = await findSourceViolations(cwd);
  if (violations.length > 0) return { ok: false, check: "build", errors: violations };
  if (!hasScript(cwd, "build")) return { ok: true, check: "build", errors: [] };
  const result = await runCommand({ argv: ["bun", "run", "build"], cwd, timeoutMs: BUILD_TIMEOUT_MS, signal });
  return toCheckResult("build", result, parseBuildErrors);
}
