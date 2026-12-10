import { lastLine, revParse, runGit } from "./run-git";
import { MAIN_REF, type MergePlan } from "./types";

const MERGE_TREE_CONFLICT_EXIT = 1;

function conflictPaths(stdout: string): string[] {
  const [, ...rest] = stdout.split("\n");
  const separator = rest.indexOf("");
  const names = separator === -1 ? rest : rest.slice(0, separator);
  return [...new Set(names.map((line) => line.trim()).filter((line) => line.length > 0))].sort();
}

export async function planMerge(repoDir: string, candidateSha: string): Promise<MergePlan> {
  const mainSha = await revParse(repoDir, MAIN_REF);
  if (!mainSha) return { kind: "failed", message: `Cannot read ${MAIN_REF} in ${repoDir}` };
  const result = await runGit(repoDir, ["merge-tree", "--write-tree", "--name-only", mainSha, candidateSha]);
  const tree = result.stdout.split("\n")[0]?.trim() ?? "";
  if (result.ok && tree.length > 0) return { kind: "clean", mainSha, tree };
  if (result.code === MERGE_TREE_CONFLICT_EXIT) return { kind: "conflict", mainSha, paths: conflictPaths(result.stdout) };
  return { kind: "failed", message: `Cannot plan the merge of ${candidateSha} into main: ${lastLine(result.stderr)}` };
}
