import { existsSync } from "node:fs";
import { join } from "node:path";
import type { VerificationResult } from "@repo/contracts";
import { parseTscErrors } from "../parser";
import { GIT_TIMEOUT_MS, TSC_TIMEOUT_MS } from "./constants";
import { runCommand } from "./run-command";
import { toCheckResult } from "./to-result";

export async function runTsc(cwd: string, signal?: AbortSignal): Promise<VerificationResult> {
  if (!existsSync(join(cwd, "tsconfig.json"))) return { ok: true, check: "tsc", errors: [] };
  const insideGit = await runCommand({
    argv: ["git", "-C", cwd, "rev-parse", "--is-inside-work-tree"],
    cwd,
    timeoutMs: GIT_TIMEOUT_MS,
    signal,
  });
  if (insideGit.kind !== "exited" || insideGit.exitCode !== 0) return toCheckResult("tsc", insideGit, parseTscErrors);
  const result = await runCommand({ argv: ["bun", "x", "tsc", "--noEmit"], cwd, timeoutMs: TSC_TIMEOUT_MS, signal });
  return toCheckResult("tsc", result, parseTscErrors);
}
