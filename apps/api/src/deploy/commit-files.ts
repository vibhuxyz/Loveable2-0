import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import type { DeployErrorCode, DeployFile } from "./types";

export const MAX_DEPLOY_BYTES = 100 * 1024 * 1024;

export type CommitFilesResult =
  | { readonly ok: true; readonly files: readonly DeployFile[] }
  | { readonly ok: false; readonly code: Extract<DeployErrorCode, "DEPLOY_TOO_LARGE" | "DEPLOY_SOURCE_UNREADABLE">; readonly message: string };

async function listFiles(dir: string): Promise<string[]> {
  const entries: string[] = [];
  for await (const entry of new Bun.Glob("**/*").scan({ cwd: dir, dot: true, onlyFiles: true })) entries.push(entry);
  return entries.sort();
}

async function readAll(dir: string, entries: readonly string[]): Promise<CommitFilesResult> {
  const sizes = await Promise.all(entries.map(async (entry) => (await stat(path.join(dir, entry))).size));
  const totalBytes = sizes.reduce((sum, size) => sum + size, 0);
  if (totalBytes > MAX_DEPLOY_BYTES) return { ok: false, code: "DEPLOY_TOO_LARGE", message: `The app is ${totalBytes} bytes, over the ${MAX_DEPLOY_BYTES}-byte deploy limit.` };
  const files = await Promise.all(entries.map(async (entry) => ({ file: entry, data: (await readFile(path.join(dir, entry))).toString("base64"), encoding: "base64" as const })));
  return { ok: true, files };
}

export async function collectCommitFiles(repoDir: string, sha: string): Promise<CommitFilesResult> {
  const dir = await mkdtemp(path.join(tmpdir(), "appwright-deploy-"));
  try {
    const archive = await $`git -C ${repoDir} archive --format=tar ${sha} | tar -x -C ${dir}`.quiet().nothrow();
    if (archive.exitCode !== 0) return { ok: false, code: "DEPLOY_SOURCE_UNREADABLE", message: `Cannot read commit ${sha}: ${archive.stderr.toString().trim()}` };
    return await readAll(dir, await listFiles(dir));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
