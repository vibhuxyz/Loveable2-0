import { MAIN_REF, runGit, treeOf } from "@repo/tools";
import type { CommitFacts } from "./types";

const NOT_ANCESTOR_EXIT_CODE = 1;

async function isOnMain(repoDir: string, sha: string): Promise<boolean> {
  const result = await runGit(repoDir, ["merge-base", "--is-ancestor", sha, MAIN_REF]);
  if (result.ok) return true;
  if (result.code === NOT_ANCESTOR_EXIT_CODE) return false;
  throw new Error(`Cannot check whether ${sha} is on main in ${repoDir}: ${result.stderr}`);
}

export async function commitFacts(repoDir: string, sha: string): Promise<CommitFacts> {
  const treeHash = await treeOf(repoDir, sha);
  if (treeHash === null) return { treeHash, isOnMain: false };
  return { treeHash, isOnMain: await isOnMain(repoDir, sha) };
}
