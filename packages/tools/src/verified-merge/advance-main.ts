import { clearMergeBlockers } from "../git";
import { lastLine, revParse, runGit } from "./run-git";
import { MAIN_REF, type AdvanceResult } from "./types";

export interface AdvanceInput {
  readonly expectedMainSha: string;
  readonly mergeSha: string;
}

async function isMainCheckedOut(repoDir: string): Promise<boolean> {
  const head = await runGit(repoDir, ["symbolic-ref", "--quiet", "HEAD"]);
  return head.ok && head.stdout === MAIN_REF;
}

async function fastForwardCheckout(repoDir: string, mergeSha: string): Promise<AdvanceResult> {
  const first = await runGit(repoDir, ["merge", "--ff-only", mergeSha]);
  if (first.ok) return { kind: "advanced" };
  if (!(await clearMergeBlockers(repoDir, first.stderr))) return { kind: "failed", message: `Cannot fast-forward main: ${lastLine(first.stderr)}` };
  const second = await runGit(repoDir, ["merge", "--ff-only", mergeSha]);
  return second.ok ? { kind: "advanced" } : { kind: "failed", message: `Cannot fast-forward main: ${lastLine(second.stderr)}` };
}

export async function advanceMain(repoDir: string, input: AdvanceInput): Promise<AdvanceResult> {
  const current = await revParse(repoDir, MAIN_REF);
  if (current === input.mergeSha) return { kind: "already-advanced" };
  if (current !== input.expectedMainSha) return { kind: "main-moved", actualSha: current };
  if (await isMainCheckedOut(repoDir)) return fastForwardCheckout(repoDir, input.mergeSha);
  const update = await runGit(repoDir, ["update-ref", MAIN_REF, input.mergeSha, input.expectedMainSha]);
  if (update.ok) return { kind: "advanced" };
  const after = await revParse(repoDir, MAIN_REF);
  return after === input.expectedMainSha ? { kind: "failed", message: `Cannot update main: ${lastLine(update.stderr)}` } : { kind: "main-moved", actualSha: after };
}
