import type { Runtime } from "@repo/agent-core";
import { MAX_SCANNED_FILES, MAX_SOURCE_BYTES, SOURCE_EXTENSION } from "./constants";

const READ_BATCH_SIZE = 16;

export interface SourceRead {
  readonly sources: ReadonlyMap<string, string>;
  readonly skipped: readonly { readonly path: string; readonly reason: string }[];
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}

export async function filesUnder(runtime: Runtime, directory: string): Promise<string[]> {
  try {
    const entries = await runtime.listDir(directory);
    return entries.map((entry) => `${directory}/${entry}`).filter((path) => SOURCE_EXTENSION.test(path));
  } catch (error) {
    if (isNotFound(error)) return [];
    throw error;
  }
}

export async function existingFiles(runtime: Runtime, directories: readonly string[]): Promise<Set<string>> {
  const unique = [...new Set(directories)].sort();
  const listed = await Promise.all(unique.map((directory) => filesUnder(runtime, directory)));
  return new Set(listed.flat());
}

async function readBatch(runtime: Runtime, paths: readonly string[]): Promise<[string, string][]> {
  return Promise.all(paths.map(async (path): Promise<[string, string]> => [path, await runtime.readFile(path)]));
}

export async function readSources(runtime: Runtime, paths: readonly string[]): Promise<SourceRead> {
  const sorted = [...new Set(paths)].sort();
  const kept = sorted.slice(0, MAX_SCANNED_FILES);
  const capped = sorted.slice(MAX_SCANNED_FILES).map((path) => ({ path, reason: `over the ${MAX_SCANNED_FILES} file limit` }));
  const batches = Array.from({ length: Math.ceil(kept.length / READ_BATCH_SIZE) }, (_, index) => kept.slice(index * READ_BATCH_SIZE, (index + 1) * READ_BATCH_SIZE));
  const read: [string, string][] = [];
  for (const batch of batches) read.push(...(await readBatch(runtime, batch)));
  const tooLarge = read.filter(([, content]) => Buffer.byteLength(content, "utf8") > MAX_SOURCE_BYTES);
  const sources = new Map(read.filter(([, content]) => Buffer.byteLength(content, "utf8") <= MAX_SOURCE_BYTES));
  return { sources, skipped: [...capped, ...tooLarge.map(([path]) => ({ path, reason: `larger than ${MAX_SOURCE_BYTES} bytes` }))] };
}
