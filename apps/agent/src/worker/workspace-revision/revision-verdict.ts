import type { TurnVerdict } from "@repo/contracts";
import type { RevisionState } from "./types";

function blocked(reason: "changed-after-verify" | "changed-during-verify" | "workspace-out-of-sync", detail: string): TurnVerdict {
  return { kind: "blocked", reason, detail };
}

export function revisionVerdict(verdict: TurnVerdict, state: RevisionState, currentTreeHash: string): TurnVerdict {
  if (verdict.kind !== "verified" && verdict.kind !== "unchecked") return verdict;
  if (state.violation) return blocked(state.violation.reason, state.violation.detail);
  const compile = state.compile;
  if (!compile) return blocked("changed-after-verify", "no verified revision was recorded for this workspace");
  if (compile.treeHash !== currentTreeHash) {
    return blocked("changed-after-verify", `files changed after verification (verified ${compile.treeHash}, now ${currentTreeHash})`);
  }
  if (verdict.kind !== "verified") return verdict;
  const browser = state.browser;
  if (!browser || browser.treeHash !== compile.treeHash || browser.buildIdSha256 !== compile.buildIdSha256) {
    return blocked("changed-after-verify", "the browser check did not run against the verified build");
  }
  return verdict;
}
