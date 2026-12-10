import { randomUUID } from "node:crypto";
import { lstat, mkdir, open, readdir, rename, rm, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

const TEMP_MARKER = ".aw-tmp-";
const FILE_MODE_BITS = 0o7777;
const ORPHAN_TEMP_MIN_AGE_MS = 10 * 60_000;
const MAX_SWEEP_ENTRIES = 50_000;
const SKIPPED_DIRS: ReadonlySet<string> = new Set(["node_modules", ".git", ".next"]);

const activeTemps = new Set<string>();

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function existingMode(target: string): Promise<number | undefined> {
  try {
    return (await stat(target)).mode & FILE_MODE_BITS;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

async function writeDurably(tempPath: string, content: string, mode: number | undefined): Promise<void> {
  const handle = await open(tempPath, "wx");
  try {
    await handle.writeFile(content, "utf8");
    if (mode !== undefined) await handle.chmod(mode);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

export async function replaceAtomically(target: string, content: string): Promise<void> {
  await mkdir(dirname(target), { recursive: true });
  const mode = await existingMode(target);
  const tempPath = join(dirname(target), `.${basename(target)}${TEMP_MARKER}${randomUUID()}`);
  activeTemps.add(tempPath);
  try {
    await writeDurably(tempPath, content, mode);
    await rename(tempPath, target);
  } catch (error) {
    await rm(tempPath, { force: true });
    throw error;
  } finally {
    activeTemps.delete(tempPath);
  }
}

async function removeIfOrphaned(path: string, now: Date): Promise<boolean> {
  if (activeTemps.has(path)) return false;
  if (now.getTime() - (await lstat(path)).mtimeMs < ORPHAN_TEMP_MIN_AGE_MS) return false;
  await rm(path, { force: true });
  return true;
}

async function readDirectory(dir: string) {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (isNotFound(error)) return [];
    throw error;
  }
}

export async function sweepOrphanTemps(root: string, now: Date): Promise<readonly string[]> {
  const removed: string[] = [];
  const queue = [root];
  for (let cursor = 0; cursor < queue.length && cursor < MAX_SWEEP_ENTRIES; cursor += 1) {
    const dir = queue[cursor] ?? root;
    const entries = (await readDirectory(dir)).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) queue.push(path);
      if (entry.isFile() && entry.name.startsWith(".") && entry.name.includes(TEMP_MARKER) && (await removeIfOrphaned(path, now))) removed.push(path);
    }
  }
  return removed.sort();
}
