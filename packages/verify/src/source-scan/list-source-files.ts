import { lstat, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import type { VerificationError } from "@repo/contracts";
import { MAX_SCANNED_FILE_BYTES, MAX_SCANNED_FILES, SCANNED_EXTENSIONS, SKIPPED_DIRS, SOURCE_ROOT } from "./constants";

export interface SourceListing {
  readonly files: readonly string[];
  readonly problems: readonly VerificationError[];
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}

async function walk(root: string, dir: string, found: string[], problems: VerificationError[]): Promise<void> {
  const entries = (await readdir(dir, { withFileTypes: true })).sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    if (found.length >= MAX_SCANNED_FILES) return;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) await walk(root, full, found, problems);
    if (!entry.isFile() || !SCANNED_EXTENSIONS.has(path.extname(entry.name))) continue;
    const size = (await lstat(full)).size;
    if (size > MAX_SCANNED_FILE_BYTES) problems.push({ file: path.relative(root, full), message: `File is ${size} bytes, over the ${MAX_SCANNED_FILE_BYTES}-byte scan limit, so it cannot be checked for secrets and gateway routes. Split it.` });
    else found.push(full);
  }
}

export async function listSourceFiles(cwd: string): Promise<SourceListing> {
  const found: string[] = [];
  const problems: VerificationError[] = [];
  try {
    const root = await realpath(cwd);
    await walk(root, path.join(root, SOURCE_ROOT), found, problems);
  } catch (error) {
    if (isNotFound(error)) return { files: [], problems: [] };
    throw error;
  }
  if (found.length >= MAX_SCANNED_FILES) problems.push({ file: SOURCE_ROOT, message: `More than ${MAX_SCANNED_FILES} source files; the rest were not scanned for secrets and gateway routes.` });
  return { files: found, problems };
}
