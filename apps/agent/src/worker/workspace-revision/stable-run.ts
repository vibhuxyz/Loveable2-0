import { execInDir, snapshotTree } from "@repo/tools";
import { withWorkspace } from "../locks";

export type StableRun<T> =
  | { readonly kind: "stable"; readonly value: T; readonly treeHash: string }
  | { readonly kind: "changed"; readonly value: T; readonly detail: string }
  | { readonly kind: "unknown"; readonly value: T; readonly detail: string };

export async function treeHashOf(dir: string): Promise<{ ok: true; treeHash: string } | { ok: false; reason: string }> {
  const snapshot = await snapshotTree(execInDir(dir));
  return snapshot.kind === "ok" ? { ok: true, treeHash: snapshot.snapshot.treeHash } : { ok: false, reason: snapshot.reason };
}

export function runStable<T>(worktreeDir: string, run: () => Promise<T>): Promise<StableRun<T>> {
  return withWorkspace(worktreeDir, async () => {
    const before = await treeHashOf(worktreeDir);
    const value = await run();
    const after = await treeHashOf(worktreeDir);
    if (!before.ok) return { kind: "unknown", value, detail: before.reason };
    if (!after.ok) return { kind: "unknown", value, detail: after.reason };
    if (before.treeHash !== after.treeHash) return { kind: "changed", value, detail: `the workspace tree changed from ${before.treeHash} to ${after.treeHash} while it was being checked` };
    return { kind: "stable", value, treeHash: after.treeHash };
  });
}

