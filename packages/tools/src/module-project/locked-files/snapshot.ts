import type { Runtime } from "@repo/agent-core";
import { isLockedPath, type EjectedLayers } from "@repo/modules";
import { isNotFoundError } from "../is-not-found";
import { LIST_TIMEOUT_MS, LOCKED_ROOTS, MAX_LOCKED_BYTES, MAX_LOCKED_FILES, READ_CONCURRENCY } from "./constants";
import type { LockedSnapshot } from "./diff";

const MISSING_ROOT = /No such file or directory/i;

async function listRoot(runtime: Runtime, root: string): Promise<string[]> {
  const result = await runtime.exec(["find", root, "-type", "f", "-not", "-path", "*/node_modules/*"], { timeoutMs: LIST_TIMEOUT_MS });
  if (result.exitCode !== 0 && !MISSING_ROOT.test(result.stderr)) {
    throw new Error(`Cannot list ${root} to verify locked files: ${result.stderr.trim() || `exit code ${result.exitCode}`}`);
  }
  return result.stdout.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
}

async function readInBatches(runtime: Runtime, paths: readonly string[]): Promise<[string, string][]> {
  const entries: [string, string][] = [];
  for (let start = 0; start < paths.length; start += READ_CONCURRENCY) {
    const batch = paths.slice(start, start + READ_CONCURRENCY);
    const read = await Promise.all(
      batch.map(async (path): Promise<[string, string] | undefined> => {
        try {
          return [path, await runtime.readFile(path)];
        } catch (error) {
          if (isNotFoundError(error)) return undefined;
          throw error;
        }
      }),
    );
    entries.push(...read.filter((entry): entry is [string, string] => entry !== undefined));
  }
  return entries;
}

function assertWithinLimits(paths: readonly string[], entries: readonly [string, string][]): void {
  if (paths.length > MAX_LOCKED_FILES) {
    throw new Error(`Cannot verify locked files: ${paths.length} files exceed the limit of ${MAX_LOCKED_FILES}, so the shell command was not run`);
  }
  const bytes = entries.reduce((total, [, content]) => total + Buffer.byteLength(content, "utf8"), 0);
  if (bytes > MAX_LOCKED_BYTES) {
    throw new Error(`Cannot verify locked files: ${bytes} bytes exceed the limit of ${MAX_LOCKED_BYTES}, so the shell command was not run`);
  }
}

export async function snapshotLockedFiles(runtime: Runtime, ejected: EjectedLayers): Promise<LockedSnapshot> {
  const listed = await Promise.all(LOCKED_ROOTS.map((root) => listRoot(runtime, root)));
  const paths = [...new Set(listed.flat())].filter((path) => isLockedPath(path, ejected)).sort();
  if (paths.length > MAX_LOCKED_FILES) assertWithinLimits(paths, []);
  const entries = await readInBatches(runtime, paths);
  assertWithinLimits(paths, entries);
  return new Map(entries);
}
