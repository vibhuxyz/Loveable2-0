import type { VerificationResult } from "@repo/contracts";
import type { WorkspaceVerifier } from "../postgres";
import { createBuildBatcher } from "./build-batcher";
import { createSerialQueue } from "./serial-queue";
import type { WorkspaceChecks } from "./types";

function isPassed(result: VerificationResult): boolean {
  return result.ok;
}

async function installAndTypecheck(
  cwd: string,
  checks: WorkspaceChecks,
  signal: AbortSignal,
): Promise<VerificationResult[]> {
  const install = await checks.install(cwd);
  if (!install.ok) return [install];
  return [await checks.typecheck(cwd, signal)];
}

async function lintOwned(
  cwd: string,
  owns: readonly string[],
  context: { checks: WorkspaceChecks; signal: AbortSignal },
): Promise<VerificationResult | undefined> {
  const target = await context.checks.lintTarget(cwd, owns);
  if (target.kind === "none") return undefined;
  const paths = target.kind === "paths" ? target.paths : undefined;
  return context.checks.lint(cwd, paths, context.signal);
}

export function createWorkspaceVerifier(workspaceDir: string, checks: WorkspaceChecks): WorkspaceVerifier {
  const queue = createSerialQueue();
  const builds = createBuildBatcher(queue, () => checks.build(workspaceDir));
  return async (task, signal) => {
    const prepared = await queue.run(() => installAndTypecheck(workspaceDir, checks, signal));
    if (!prepared.every(isPassed)) return prepared;
    const lint = await lintOwned(workspaceDir, task.owns, { checks, signal });
    const linted = lint ? [...prepared, lint] : prepared;
    if (lint && !lint.ok) return linted;
    return [...linted, await builds.request()];
  };
}
