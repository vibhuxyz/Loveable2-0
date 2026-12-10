import { lastLine, runGit } from "./run-git";

export interface MergeCommitInput {
  readonly tree: string;
  readonly mainSha: string;
  readonly candidateSha: string;
  readonly message: string;
}

export type MergeCommitResult = { readonly ok: true; readonly sha: string } | { readonly ok: false; readonly message: string };

export async function createMergeCommit(repoDir: string, input: MergeCommitInput): Promise<MergeCommitResult> {
  const result = await runGit(repoDir, ["commit-tree", input.tree, "-p", input.mainSha, "-p", input.candidateSha, "-m", input.message]);
  if (!result.ok || result.stdout.length === 0) return { ok: false, message: `Cannot create the merge commit: ${lastLine(result.stderr)}` };
  return { ok: true, sha: result.stdout };
}
