import { canMerge, type TurnVerdict } from "@repo/contracts";
import { clearMergeIntent, markTurnMerged, recordMergeIntent, type JobFenceRef, type MergeIntent } from "@repo/db";
import { withRepoLock } from "@repo/tools";
import { projectRepoPath, sessionBranchName } from "@repo/workspace";
import { isBrowserCheckEnabled } from "../browser-check-step";
import type { PersistFields } from "../persist";
import { mergedMessage, notMergedMessage } from "../turn-verdict";
import { mergeVerified, resumeMerge } from "./merge-verified";
import { reverifyMerge } from "./reverify-merge";
import type { MergeDeps, MergeOutcome } from "./types";

export interface MergeTurnContext {
  readonly fence: JobFenceRef;
  readonly projectId: string;
  readonly sessionId: string;
  readonly worktreeSessionId: string;
  readonly worktreeDir: string;
  readonly persist: (fields: PersistFields) => Promise<unknown>;
}

export interface CandidateTurn {
  readonly verdict: TurnVerdict;
  readonly candidateSha: string;
  readonly verifiedTreeHash: string;
}

function mergeDeps(context: MergeTurnContext): MergeDeps {
  const repoDir = projectRepoPath(context.projectId);
  return {
    withMergeLock: (task) => withRepoLock(repoDir, task),
    reverify: (mergeSha) =>
      reverifyMerge(
        { projectId: context.projectId, sessionId: context.sessionId, repoDir, envSourceDir: context.worktreeDir, persist: context.persist, isBrowserEnabled: isBrowserCheckEnabled() },
        mergeSha,
      ),
    recordIntent: (intent) => recordMergeIntent(context.fence, intent),
    recordMerged: (merged) => markTurnMerged(context.fence, merged),
    clearIntent: () => clearMergeIntent(context.fence),
    now: () => new Date(),
  };
}

export function outcomeMessage(outcome: MergeOutcome, verdict: TurnVerdict): string {
  switch (outcome.kind) {
    case "merged":
      return mergedMessage(outcome.verdict ?? verdict);
    case "conflict":
      return `⚠️ Verification passed, but the merge to main hit a conflict in: ${outcome.paths.join(", ")}. Main was not changed. Resolve it in the Diff tab.`;
    case "blocked":
      return notMergedMessage(outcome.verdict);
    case "failed":
      return `⚠️ Verification passed, but merging to main failed: ${outcome.message}. Main was not changed.`;
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
}

export async function mergeCandidate(context: MergeTurnContext, candidate: CandidateTurn): Promise<MergeOutcome | undefined> {
  if (!canMerge(candidate.verdict)) {
    await context.persist({ role: "assistant", type: "text", content: notMergedMessage(candidate.verdict), data: { merge: { merged: false, verdict: candidate.verdict.kind } } });
    return undefined;
  }
  const outcome = await mergeVerified(
    {
      repoDir: projectRepoPath(context.projectId),
      candidateSha: candidate.candidateSha,
      verifiedTreeHash: candidate.verifiedTreeHash,
      message: `merge ${sessionBranchName(context.worktreeSessionId)}`,
    },
    mergeDeps(context),
  );
  await context.persist({ role: "assistant", type: "text", content: outcomeMessage(outcome, candidate.verdict), data: { merge: { merged: outcome.kind === "merged", kind: outcome.kind } } });
  return outcome;
}

export function resumeInterruptedMerge(context: MergeTurnContext, intent: MergeIntent): Promise<MergeOutcome> {
  return resumeMerge(projectRepoPath(context.projectId), intent, mergeDeps(context));
}
