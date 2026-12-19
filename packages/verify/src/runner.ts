import type { VerificationResult } from "@repo/contracts";
import { runBuild, runLint, runTsc } from "./checks";
import { runInstall } from "./install";

export async function verifyInstalledWorkspace(cwd: string): Promise<VerificationResult[]> {
  const tscResult = await runTsc(cwd);
  if (!tscResult.ok) {
    return [tscResult];
  }
  const buildResult = await runBuild(cwd);
  if (!buildResult.ok) {
    return [tscResult, buildResult];
  }
  const lintResult = await runLint(cwd);
  return [tscResult, buildResult, lintResult];
}

export async function verifyWorkspace(cwd: string): Promise<VerificationResult[]> {
  const installResult = await runInstall(cwd);
  if (!installResult.ok) {
    return [installResult];
  }
  return verifyInstalledWorkspace(cwd);
}
