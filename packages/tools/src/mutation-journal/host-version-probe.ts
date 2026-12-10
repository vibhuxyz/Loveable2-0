import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { execInDir } from "../tree-snapshot";
import type { ConflictProbe, FileState } from "./reconcile-conflicts";

const MAX_PROBE_BYTES = 64 * 1024 * 1024;

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}

async function insideRoot(root: string, relative: string): Promise<string | undefined> {
  const candidate = path.resolve(root, relative);
  if (!candidate.startsWith(root + path.sep)) return undefined;
  const resolved = await realpath(candidate);
  return resolved.startsWith(root + path.sep) ? resolved : undefined;
}

async function fileState(root: string, relative: string): Promise<FileState> {
  try {
    const absolute = await insideRoot(root, relative);
    if (!absolute) return { kind: "unreadable", reason: "the path resolves outside the workspace" };
    if ((await stat(absolute)).size > MAX_PROBE_BYTES) return { kind: "unreadable", reason: `larger than ${MAX_PROBE_BYTES} bytes` };
    return { kind: "present", sha256: createHash("sha256").update(await readFile(absolute)).digest("hex") };
  } catch (error) {
    if (isNotFound(error)) return { kind: "absent" };
    throw error;
  }
}

export async function hostConflictProbe(worktreeDir: string): Promise<ConflictProbe> {
  const root = await realpath(worktreeDir);
  const exec = execInDir(root);
  return {
    state: (relative) => fileState(root, relative),
    matchesCommitted: async (relative) => {
      const listed = await exec(["git", "ls-tree", "HEAD", "--", relative]);
      if (listed.exitCode !== 0) return false;
      const committedId = /^\d+ blob ([0-9a-f]+)\t/.exec(listed.stdout)?.[1];
      const state = await fileState(root, relative);
      if (!committedId) return listed.stdout.trim() === "" && state.kind === "absent";
      if (state.kind !== "present") return false;
      const hashed = await exec(["git", "hash-object", "--", relative]);
      return hashed.exitCode === 0 && hashed.stdout.trim() === committedId;
    },
  };
}
