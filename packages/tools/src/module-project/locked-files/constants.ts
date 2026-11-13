export const LOCKED_ROOTS = ["src/modules", "src/components/patterns"] as const;
export const MAX_LOCKED_FILES = 2000;
export const MAX_LOCKED_BYTES = 8 * 1024 * 1024;
export const READ_CONCURRENCY = 16;
export const LIST_TIMEOUT_MS = 20_000;
export const MAX_REPORTED_PATHS = 20;
export const READ_ONLY_COMMANDS: ReadonlySet<string> = new Set(["ls", "cat", "head", "tail", "wc", "pwd", "grep", "rg"]);
