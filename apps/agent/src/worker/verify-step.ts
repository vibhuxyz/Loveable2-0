import type { VerificationResult } from "@repo/contracts";
import {
  shouldRetryVerification,
  type VerifyOutcome,
} from "@repo/decision-engine";
import { verifyWorkspace } from "@repo/verify";
import { attachVerification } from "./attach-verification";
import { publishStatus } from "./persist";
import { collectIdentity, recordCompileVerified, recordViolation, runStable, type StableRun } from "./workspace-revision";

export interface VerifyStepParams {
  sessionId: string;
  worktreeDir: string;
  maxAttempts: number;
  history: VerifyOutcome[];
}

export interface VerifyStepResult {
  passed: boolean;
  outputText: string;
  shouldRetry: boolean;
  stuck: boolean;
  results: VerificationResult[];
}

async function recordCompileRevision(worktreeDir: string, run: StableRun<VerificationResult[]>, passed: boolean): Promise<void> {
  if (run.kind === "changed") recordViolation(worktreeDir, { reason: "changed-during-verify", detail: run.detail });
  if (run.kind === "unknown") recordViolation(worktreeDir, { reason: "workspace-out-of-sync", detail: run.detail });
  if (run.kind === "stable" && passed) recordCompileVerified(worktreeDir, await collectIdentity(worktreeDir, run.treeHash));
}

export async function runVerifyStep(
  params: VerifyStepParams,
): Promise<VerifyStepResult> {
  const { sessionId, worktreeDir, maxAttempts, history } = params;
  publishStatus(sessionId, "RUNNING", "Verifying workspace changes…");
  const run = await runStable(worktreeDir, () => verifyWorkspace(worktreeDir));
  const results = run.value;
  await attachVerification(sessionId, results);

  const passed = results.every((r) => r.ok);
  await recordCompileRevision(worktreeDir, run, passed);
  const failure = results.find((r) => !r.ok);
  const outputText = failure
    ? failure.errors
        .map((e) => `${e.file ?? ""}:${e.line ?? 0}:${e.col ?? 0} ${e.message}`)
        .join("\n")
    : "";

  history.push({ passed, output: outputText });

  if (passed) {
    return { passed: true, outputText: "", shouldRetry: false, stuck: false, results };
  }

  const shouldRetry = shouldRetryVerification(history, maxAttempts);
  const stuck = history.at(-2)?.output === outputText;

  return { passed: false, outputText, shouldRetry, stuck, results };
}
