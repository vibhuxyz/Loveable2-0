export const SOURCE_ROOT = "src";
export const SCANNED_EXTENSIONS: ReadonlySet<string> = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
export const SKIPPED_DIRS: ReadonlySet<string> = new Set(["node_modules", ".next", "dist", "build", "out"]);
export const MAX_SCANNED_FILE_BYTES = 512 * 1024;
export const MAX_SCANNED_FILES = 2_000;
