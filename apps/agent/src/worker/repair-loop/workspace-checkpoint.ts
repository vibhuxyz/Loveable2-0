import { restorePaths } from "@repo/blueprint";
import { differingPaths, snapshotTree, type ExecArgv, type TreeSnapshot } from "@repo/tools";
import { renderAttemptDiff } from "../attempt-diff";

export interface RepairCheckpoint {
  take(): Promise<TreeSnapshot | undefined>;
  changesSince(before: TreeSnapshot): Promise<string>;
  restore(before: TreeSnapshot): Promise<boolean>;
}

const NO_CHANGES = "(no file changes)";

async function current(exec: ExecArgv): Promise<TreeSnapshot | undefined> {
  const result = await snapshotTree(exec);
  return result.kind === "ok" ? result.snapshot : undefined;
}

async function changesSince(exec: ExecArgv, before: TreeSnapshot): Promise<string> {
  const after = await current(exec);
  if (!after) return "(changes could not be listed)";
  if (after.treeHash === before.treeHash) return NO_CHANGES;
  const [stat, diff] = await Promise.all([
    exec(["git", "diff", "--stat", before.treeHash, after.treeHash]),
    exec(["git", "diff", "--no-color", "--unified=2", before.treeHash, after.treeHash]),
  ]);
  return renderAttemptDiff({ stat: stat.stdout, diff: diff.stdout, newFiles: [] }) || NO_CHANGES;
}

async function restore(exec: ExecArgv, before: TreeSnapshot): Promise<boolean> {
  const after = await current(exec);
  if (!after) return false;
  const paths = differingPaths(before.blobs, after.blobs);
  if (paths.length === 0) return true;
  if ((await restorePaths(exec, before, paths)) !== undefined) return false;
  return (await current(exec))?.treeHash === before.treeHash;
}

export function workspaceCheckpoint(exec: ExecArgv, settle: () => Promise<boolean>): RepairCheckpoint {
  return {
    take: () => current(exec),
    changesSince: (before) => changesSince(exec, before),
    restore: async (before) => (await restore(exec, before)) && (await settle()),
  };
}
