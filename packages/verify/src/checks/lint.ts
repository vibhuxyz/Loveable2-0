import type { VerificationResult } from "@repo/contracts";
import { parseLintErrors } from "../parser";
import { LINT_TIMEOUT_MS } from "./constants";
import { hasScript } from "./has-script";
import { runCommand } from "./run-command";
import { toCheckResult } from "./to-result";
import type { LintOptions } from "./types";

export async function runLint(cwd: string, options: LintOptions = {}): Promise<VerificationResult> {
  if (!hasScript(cwd, "lint")) return { ok: true, check: "lint", errors: [] };
  const pathArgs = options.paths && options.paths.length > 0 ? ["--", ...options.paths] : [];
  const result = await runCommand({
    argv: ["bun", "run", "lint", ...pathArgs],
    cwd,
    timeoutMs: LINT_TIMEOUT_MS,
    signal: options.signal,
  });
  return toCheckResult("lint", result, parseLintErrors);
}
