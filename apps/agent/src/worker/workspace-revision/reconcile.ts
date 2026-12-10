import { differingPaths, snapshotTree, type ExecArgv, type TreeSnapshot } from "@repo/tools";

const MAX_REPORTED_PATHS = 20;

export interface ReconcilePorts {
  readonly sandbox: ExecArgv;
  readonly host: ExecArgv;
  readonly copyToHost: (path: string) => Promise<void>;
  readonly removeFromHost: (path: string) => Promise<void>;
}

export type ReconcileResult =
  | { readonly kind: "in-sync"; readonly treeHash: string }
  | { readonly kind: "reconciled"; readonly treeHash: string; readonly paths: readonly string[] }
  | { readonly kind: "out-of-sync"; readonly detail: string };

async function both(ports: ReconcilePorts): Promise<{ sandbox: TreeSnapshot; host: TreeSnapshot } | string> {
  const [sandbox, host] = await Promise.all([snapshotTree(ports.sandbox), snapshotTree(ports.host)]);
  if (sandbox.kind === "failed") return sandbox.reason;
  if (host.kind === "failed") return host.reason;
  return { sandbox: sandbox.snapshot, host: host.snapshot };
}

function listed(paths: readonly string[]): string {
  const shown = paths.slice(0, MAX_REPORTED_PATHS).join(", ");
  return paths.length > MAX_REPORTED_PATHS ? `${shown} (+${paths.length - MAX_REPORTED_PATHS} more)` : shown;
}

function isFileSystemError(error: unknown): error is Error & { code: string } {
  return error instanceof Error && "code" in error && typeof error.code === "string";
}

async function copyPaths(ports: ReconcilePorts, sandbox: TreeSnapshot, paths: readonly string[]): Promise<string[]> {
  const failures: string[] = [];
  for (const path of paths) {
    try {
      if (sandbox.blobs.has(path)) await ports.copyToHost(path);
      else await ports.removeFromHost(path);
    } catch (error) {
      if (!isFileSystemError(error)) throw error;
      failures.push(`${path} (${error.code})`);
    }
  }
  return failures;
}

export async function reconcileRevision(ports: ReconcilePorts): Promise<ReconcileResult> {
  const first = await both(ports);
  if (typeof first === "string") return { kind: "out-of-sync", detail: first };
  if (first.sandbox.treeHash === first.host.treeHash) return { kind: "in-sync", treeHash: first.host.treeHash };
  const paths = differingPaths(first.sandbox.blobs, first.host.blobs);
  const failures = await copyPaths(ports, first.sandbox, paths);
  if (failures.length > 0) return { kind: "out-of-sync", detail: `the host workspace could not take: ${listed(failures)}` };
  const second = await both(ports);
  if (typeof second === "string") return { kind: "out-of-sync", detail: second };
  if (second.sandbox.treeHash === second.host.treeHash) return { kind: "reconciled", treeHash: second.host.treeHash, paths };
  const remaining = differingPaths(second.sandbox.blobs, second.host.blobs);
  return { kind: "out-of-sync", detail: `the sandbox and host copies still differ after one reconcile: ${listed(remaining)}` };
}
