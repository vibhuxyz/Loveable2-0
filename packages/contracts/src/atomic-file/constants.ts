export const ATOMIC_TEMP_MARKER = ".aw-tmp-";
export const ATOMIC_TEMP_EXCLUDE_PATHSPEC = ":(exclude,glob)**/.*.aw-tmp-*";
export const ORPHAN_TEMP_MIN_AGE_MS = 10 * 60_000;
export const MAX_SWEEP_ENTRIES = 50_000;
export const SWEEP_SKIPPED_DIRS: ReadonlySet<string> = new Set(["node_modules", ".git", ".next"]);
export const FILE_MODE_BITS = 0o7777;
