import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import type { ModuleFile } from "../install";

export const LIBRARY_ROOT = path.resolve(import.meta.dir, "../../library");
const MAX_MODULE_FILE_BYTES = 128 * 1024;
const MAX_MODULE_FILES = 200;
const APP_MODULES_DIR = "src/modules";
const APP_ROUTES_DIR = "src/app";

export interface ModuleSources {
  readonly core: readonly ModuleFile[];
  readonly mounts: readonly ModuleFile[];
  readonly config: ModuleFile;
  readonly extend: ModuleFile;
  readonly skipped: readonly { path: string; reason: string }[];
}

async function walk(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)])),
  );
  return nested.flat().sort();
}

async function readInside(root: string, file: string): Promise<{ content: string } | { skip: string }> {
  const resolved = await realpath(file);
  if (!resolved.startsWith(`${root}${path.sep}`)) return { skip: "resolves outside the module library" };
  if ((await stat(resolved)).size > MAX_MODULE_FILE_BYTES) return { skip: `is larger than ${MAX_MODULE_FILE_BYTES} bytes` };
  return { content: await readFile(resolved, "utf8") };
}

async function readTree(root: string, directory: string, targetDir: string, skipped: { path: string; reason: string }[]): Promise<ModuleFile[]> {
  const files = (await walk(directory)).slice(0, MAX_MODULE_FILES);
  const read = await Promise.all(files.map(async (file) => ({ file, result: await readInside(root, file) })));
  return read.flatMap(({ file, result }) => {
    const relative = path.relative(directory, file).split(path.sep).join("/");
    if ("skip" in result) {
      skipped.push({ path: `${targetDir}/${relative}`, reason: result.skip });
      return [];
    }
    return [{ path: `${targetDir}/${relative}`, content: result.content }];
  });
}

export async function readModuleSources(moduleId: string): Promise<ModuleSources> {
  const root = await realpath(LIBRARY_ROOT);
  const moduleDir = path.join(root, moduleId);
  const skipped: { path: string; reason: string }[] = [];
  const [core, mounts, config, extend] = await Promise.all([
    readTree(root, path.join(moduleDir, "core"), `${APP_MODULES_DIR}/${moduleId}/core`, skipped),
    readTree(root, path.join(moduleDir, "mounts"), APP_ROUTES_DIR, skipped),
    readFile(path.join(moduleDir, "config.ts"), "utf8"),
    readFile(path.join(moduleDir, "extend.ts"), "utf8"),
  ]);
  return {
    core,
    mounts,
    config: { path: `${APP_MODULES_DIR}/${moduleId}/config.ts`, content: config },
    extend: { path: `${APP_MODULES_DIR}/${moduleId}/extend.ts`, content: extend },
    skipped,
  };
}
