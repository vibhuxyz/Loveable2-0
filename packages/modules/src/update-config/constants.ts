export const MAX_CONFIG_PATH_CHARS = 200;
export const MAX_PATCH_BYTES = 16 * 1024;
export const MAX_CONFIG_FILE_BYTES = 64 * 1024;
export const MAX_PATCH_DEPTH = 8;
export const MAX_REPORTED_ISSUES = 20;
export const FORBIDDEN_PATCH_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
