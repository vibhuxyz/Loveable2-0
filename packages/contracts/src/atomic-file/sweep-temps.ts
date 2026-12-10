import { lstat, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { isActiveTemp } from "./active-temps";
import { MAX_SWEEP_ENTRIES, ORPHAN_TEMP_MIN_AGE_MS, SWEEP_SKIPPED_DIRS } from "./constants";
import { isAtomicTempName } from "./replace-atomically";

export interface SweepSkip {
  readonly path: string;
  readonly reason: string;
}

export interface SweepResult {
  readonly removed: readonly string[];
  readonly skipped: readonly SweepSkip[];
  readonly isTruncated: boolean;
}

interface SweepState {
  readonly root: string;
  readonly now: Date;
  readonly removed: string[];
  readonly skipped: SweepSkip[];
}

async function sweepTemp(state: SweepState, absolute: string): Promise<void> {
  const relative = path.relative(state.root, absolute);
  if (isActiveTemp(absolute)) {
    state.skipped.push({ path: relative, reason: "a write is still using it" });
    return;
  }
  const ageMs = state.now.getTime() - (await lstat(absolute)).mtimeMs;
  if (ageMs < ORPHAN_TEMP_MIN_AGE_MS) {
    state.skipped.push({ path: relative, reason: `younger than ${ORPHAN_TEMP_MIN_AGE_MS} ms, may belong to a running write` });
    return;
  }
  await rm(absolute, { force: true });
  state.removed.push(relative);
}

async function listDirectory(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => !(entry.isDirectory() && SWEEP_SKIPPED_DIRS.has(entry.name)))
    .map((entry) => (entry.isDirectory() ? `${path.join(dir, entry.name)}/` : path.join(dir, entry.name)))
    .sort();
}

export async function sweepAtomicTemps(root: string, now: Date): Promise<SweepResult> {
  const state: SweepState = { root, now, removed: [], skipped: [] };
  const queue = [`${root}/`];
  let cursor = 0;
  while (cursor < queue.length && cursor < MAX_SWEEP_ENTRIES) {
    const next = queue[cursor] ?? "";
    cursor += 1;
    if (next.endsWith("/")) {
      queue.push(...(await listDirectory(next.slice(0, -1))));
      continue;
    }
    if (isAtomicTempName(path.basename(next))) await sweepTemp(state, next);
  }
  return { removed: state.removed.sort(), skipped: state.skipped.sort((a, b) => a.path.localeCompare(b.path)), isTruncated: cursor < queue.length };
}
