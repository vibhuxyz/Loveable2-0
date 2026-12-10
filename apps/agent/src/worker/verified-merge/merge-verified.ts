import { canMerge, type TurnVerdict, type VerificationIdentity } from "@repo/contracts";
import type { MergeIntent } from "@repo/db";
import { advanceMain, createMergeCommit, planMerge } from "@repo/tools";
import type { MergeDeps, MergeOutcome, MergeRequest } from "./types";

const MAX_MAIN_RACES = 2;

interface Prepared {
  readonly intent: MergeIntent;
  readonly reverified: TurnVerdict | undefined;
  readonly identity?: VerificationIdentity;
}

function reverifyFailed(verdict: TurnVerdict): MergeOutcome {
  const detail = verdict.kind === "failed" ? verdict.reasons.join("; ") : verdict.kind === "blocked" ? verdict.reason : verdict.kind;
  return { kind: "blocked", verdict: { kind: "blocked", reason: "main-advanced-reverify-failed", detail } };
}

async function prepare(request: MergeRequest, deps: MergeDeps): Promise<Prepared | MergeOutcome> {
  const plan = await planMerge(request.repoDir, request.candidateSha);
  if (plan.kind === "conflict") return { kind: "conflict", paths: plan.paths };
  if (plan.kind === "failed") return { kind: "failed", message: plan.message };
  const commit = await createMergeCommit(request.repoDir, { tree: plan.tree, mainSha: plan.mainSha, candidateSha: request.candidateSha, message: request.message });
  if (!commit.ok) return { kind: "failed", message: commit.message };
  const intent: MergeIntent = { candidateSha: request.candidateSha, expectedMainSha: plan.mainSha, mergeSha: commit.sha, mergeTree: plan.tree };
  if (plan.tree === request.verifiedTreeHash) return { intent, reverified: undefined };
  const reverified = await deps.reverify(commit.sha);
  if (!canMerge(reverified.verdict) || reverified.tree !== plan.tree) return reverifyFailed(reverified.verdict);
  return { intent, reverified: reverified.verdict, ...(reverified.identity ? { identity: reverified.identity } : {}) };
}

async function attempt(request: MergeRequest, deps: MergeDeps): Promise<MergeOutcome | "main-moved"> {
  const prepared = await prepare(request, deps);
  if ("kind" in prepared) return prepared;
  await deps.recordIntent(prepared.intent);
  const advanced = await advanceMain(request.repoDir, { expectedMainSha: prepared.intent.expectedMainSha, mergeSha: prepared.intent.mergeSha });
  if (advanced.kind === "main-moved") {
    await deps.clearIntent();
    return "main-moved";
  }
  if (advanced.kind === "failed") {
    await deps.clearIntent();
    return { kind: "failed", message: advanced.message };
  }
  await deps.recordMerged({
    mergeSha: prepared.intent.mergeSha,
    mergedAt: deps.now(),
    verifiedTreeHash: prepared.intent.mergeTree,
    ...(prepared.identity ? { verifiedIdentity: prepared.identity } : {}),
  });
  return { kind: "merged", mergeSha: prepared.intent.mergeSha, reverified: prepared.reverified !== undefined, verdict: prepared.reverified };
}

export function mergeVerified(request: MergeRequest, deps: MergeDeps): Promise<MergeOutcome> {
  return deps.withMergeLock(async () => {
    for (let race = 0; race < MAX_MAIN_RACES; race += 1) {
      const outcome = await attempt(request, deps);
      if (outcome !== "main-moved") return outcome;
    }
    return { kind: "failed", message: "main kept moving while this merge was being prepared" };
  });
}

export function resumeMerge(repoDir: string, intent: MergeIntent, deps: MergeDeps): Promise<MergeOutcome> {
  return deps.withMergeLock(async () => {
    const advanced = await advanceMain(repoDir, { expectedMainSha: intent.expectedMainSha, mergeSha: intent.mergeSha });
    if (advanced.kind === "advanced" || advanced.kind === "already-advanced") {
      await deps.recordMerged({ mergeSha: intent.mergeSha, mergedAt: deps.now(), verifiedTreeHash: intent.mergeTree });
      return { kind: "merged", mergeSha: intent.mergeSha, reverified: false, verdict: undefined };
    }
    await deps.clearIntent();
    if (advanced.kind === "failed") return { kind: "failed", message: advanced.message };
    return { kind: "blocked", verdict: { kind: "blocked", reason: "changed-after-verify", detail: "main moved before an interrupted merge could finish" } };
  });
}
