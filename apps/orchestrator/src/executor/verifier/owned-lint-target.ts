import { realpath, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { createWriteFence } from "@repo/planner";
import { LINTABLE_EXTENSIONS, LINTABLE_GLOB, MAX_LINT_PATHS } from "./constants";
import type { LintTarget } from "./types";

type Found = readonly string[] | "overflow";

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}

async function existingRealPath(path: string): Promise<string | undefined> {
  try {
    return await realpath(path);
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

function isInside(root: string, target: string): boolean {
  return target === root || target.startsWith(`${root}${sep}`);
}

async function scanDirectory(directory: string, prefix: string): Promise<Found> {
  const found: string[] = [];
  for await (const file of new Bun.Glob(LINTABLE_GLOB).scan({ cwd: directory })) {
    if (found.length >= MAX_LINT_PATHS) return "overflow";
    found.push(join(prefix, file));
  }
  return found;
}

async function lintableFiles(root: string, prefix: string): Promise<Found> {
  const target = await existingRealPath(resolve(root, prefix));
  if (!target || !isInside(root, target)) return [];
  if ((await stat(target)).isDirectory()) return scanDirectory(target, prefix);
  return LINTABLE_EXTENSIONS.has(extname(target)) ? [prefix] : [];
}

export async function ownedLintTarget(workspaceDir: string, owns: readonly string[]): Promise<LintTarget> {
  const prefixes = createWriteFence(owns).ownedPrefixes;
  if (prefixes.length > MAX_LINT_PATHS) return { kind: "project" };
  const root = await realpath(workspaceDir);
  const found = await Promise.all(prefixes.map((prefix) => lintableFiles(root, prefix)));
  const lists = found.filter((entry): entry is readonly string[] => entry !== "overflow");
  if (lists.length < found.length) return { kind: "project" };
  const paths = [...new Set(lists.flat())].sort();
  if (paths.length > MAX_LINT_PATHS) return { kind: "project" };
  return paths.length === 0 ? { kind: "none" } : { kind: "paths", paths };
}
