import type { Runtime } from "@repo/agent-core";
import type { LegacyHandoff } from "@repo/db";

export const LEGACY_HANDOFF_PATHS = ["memory/PRD.md", "app/memory/PRD.md"] as const;
const LEGACY_DIRS_DEEPEST_FIRST = ["app/memory", "memory", "app"] as const;
const MAX_LEGACY_HANDOFF_BYTES = 64 * 1024;
const COMMAND_TIMEOUT_MS = 10_000;

export interface LegacyMigration {
  readonly imported: readonly string[];
  readonly removedDirs: readonly string[];
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
}

export interface MigrationTarget {
  readonly projectId: string;
  readonly sessionId: string;
  readonly importHandoff: (handoff: LegacyHandoff) => Promise<void>;
}

async function existing(runtime: Runtime, paths: readonly string[]): Promise<string[]> {
  const listed = await runtime.exec(["ls", "-d", ...paths], { timeoutMs: COMMAND_TIMEOUT_MS });
  const present = new Set(listed.stdout.split("\n").map((line) => line.trim()));
  return paths.filter((path) => present.has(path));
}

async function importOne(runtime: Runtime, path: string, target: MigrationTarget): Promise<string | undefined> {
  const content = (await runtime.readFile(path)).trim();
  if (Buffer.byteLength(content, "utf8") > MAX_LEGACY_HANDOFF_BYTES) return `larger than ${MAX_LEGACY_HANDOFF_BYTES} bytes`;
  if (content.length > 0) await target.importHandoff({ projectId: target.projectId, sessionId: target.sessionId, content });
  const removed = await runtime.exec(["rm", "-f", path], { timeoutMs: COMMAND_TIMEOUT_MS });
  return removed.exitCode === 0 ? undefined : `could not delete: ${removed.stderr.trim()}`;
}

async function removeEmptyDirs(runtime: Runtime): Promise<string[]> {
  const removed: string[] = [];
  for (const dir of LEGACY_DIRS_DEEPEST_FIRST) {
    const result = await runtime.exec(["rmdir", dir], { timeoutMs: COMMAND_TIMEOUT_MS });
    if (result.exitCode === 0) removed.push(dir);
  }
  return removed;
}

export async function migrateLegacyHandoff(runtime: Runtime, target: MigrationTarget): Promise<LegacyMigration> {
  const found = await existing(runtime, LEGACY_HANDOFF_PATHS);
  if (found.length === 0) return { imported: [], removedDirs: [], skipped: [] };
  const imported: string[] = [];
  const skipped: { path: string; reason: string }[] = [];
  for (const path of found) {
    const reason = await importOne(runtime, path, target);
    if (reason) skipped.push({ path, reason });
    else imported.push(path);
  }
  return { imported, removedDirs: await removeEmptyDirs(runtime), skipped };
}
