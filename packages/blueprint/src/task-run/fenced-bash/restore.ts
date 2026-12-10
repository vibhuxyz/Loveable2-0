import type { ExecArgv, TreeSnapshot } from "@repo/tools";

export async function restorePaths(exec: ExecArgv, before: TreeSnapshot, paths: readonly string[]): Promise<string | undefined> {
  const existed = paths.filter((path) => before.blobs.has(path));
  const created = paths.filter((path) => !before.blobs.has(path));
  if (existed.length > 0) {
    const restored = await exec(["git", "restore", `--source=${before.treeHash}`, "--worktree", "--", ...existed]);
    if (restored.exitCode !== 0) return `git restore failed: ${restored.stderr.trim()}`;
  }
  if (created.length > 0) {
    const removed = await exec(["rm", "-f", "--", ...created]);
    if (removed.exitCode !== 0) return `rm failed: ${removed.stderr.trim()}`;
  }
  return undefined;
}
