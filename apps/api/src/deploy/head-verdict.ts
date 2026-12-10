import type { CommitVerdictKind } from "@repo/contracts";
import { verdictForMergeSha, verdictsForCandidateShas } from "@repo/db";
import { $ } from "bun";

const KNOWN_BAD: ReadonlySet<CommitVerdictKind> = new Set(["failed", "blocked"]);
const MAX_HISTORY_COMMITS = 500;

async function commitsSinceVerified(repoDir: string, headSha: string, lastVerifiedSha: string | null): Promise<string[] | null> {
  const range = lastVerifiedSha ? `${lastVerifiedSha}..${headSha}` : headSha;
  const result = await $`git -C ${repoDir} rev-list --parents --max-count=${MAX_HISTORY_COMMITS + 1} ${range}`.quiet().nothrow();
  if (result.exitCode !== 0) return null;
  const lines = result.stdout.toString().trim().split("\n").filter((line) => line.length > 0);
  if (lines.length > MAX_HISTORY_COMMITS) return null;
  return [...new Set(lines.flatMap((line) => line.split(/\s+/)))];
}

export async function headVerdict(input: { projectId: string; repoDir: string; headSha: string; lastVerifiedSha: string | null }): Promise<CommitVerdictKind> {
  const recorded = await verdictForMergeSha(input.projectId, input.headSha);
  if (recorded !== "unknown") return recorded;
  const history = await commitsSinceVerified(input.repoDir, input.headSha, input.lastVerifiedSha);
  if (!history) return "unknown";
  const candidates = await verdictsForCandidateShas(input.projectId, history);
  return candidates.find((verdict) => KNOWN_BAD.has(verdict)) ?? "unknown";
}
