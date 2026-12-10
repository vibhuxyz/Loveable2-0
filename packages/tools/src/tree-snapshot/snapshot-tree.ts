import { randomUUID } from "node:crypto";
import { ATOMIC_TEMP_EXCLUDE_PATHSPEC } from "@repo/contracts/files";
import { parseStagedEntries } from "./parse-staged";
import type { ExecArgv, SnapshotResult } from "./types";

const TEMP_INDEX_DIR = "/tmp";

function withIndex(indexPath: string, args: readonly string[]): string[] {
  return ["env", `GIT_INDEX_FILE=${indexPath}`, "git", ...args];
}

function failure(step: string, stderr: string): SnapshotResult {
  return { kind: "failed", reason: `Cannot snapshot the workspace tree: ${step} failed: ${stderr.trim()}` };
}

async function seedIndex(exec: ExecArgv, tempIndex: string): Promise<void> {
  const located = await exec(["git", "rev-parse", "--git-path", "index"]);
  const realIndex = located.stdout.trim();
  if (located.exitCode === 0 && realIndex.length > 0) await exec(["cp", "-p", realIndex, tempIndex]);
}

export async function snapshotTree(exec: ExecArgv): Promise<SnapshotResult> {
  const tempIndex = `${TEMP_INDEX_DIR}/appwright-tree-${randomUUID()}.index`;
  try {
    await seedIndex(exec, tempIndex);
    const added = await exec(withIndex(tempIndex, ["add", "-A", "--", ".", ATOMIC_TEMP_EXCLUDE_PATHSPEC]));
    if (added.exitCode !== 0) return failure("git add", added.stderr);
    const tree = await exec(withIndex(tempIndex, ["write-tree"]));
    if (tree.exitCode !== 0) return failure("git write-tree", tree.stderr);
    const staged = await exec(withIndex(tempIndex, ["ls-files", "-s", "-z"]));
    if (staged.exitCode !== 0) return failure("git ls-files", staged.stderr);
    return { kind: "ok", snapshot: { treeHash: tree.stdout.trim(), blobs: parseStagedEntries(staged.stdout) } };
  } finally {
    await exec(["rm", "-f", tempIndex]);
  }
}
