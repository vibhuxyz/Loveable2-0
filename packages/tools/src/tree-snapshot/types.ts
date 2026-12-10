export interface ExecResult {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number;
}

export type ExecArgv = (argv: string[]) => Promise<ExecResult>;

export interface TreeSnapshot {
  readonly treeHash: string;
  readonly blobs: ReadonlyMap<string, string>;
}

export type SnapshotResult = { readonly kind: "ok"; readonly snapshot: TreeSnapshot } | { readonly kind: "failed"; readonly reason: string };
