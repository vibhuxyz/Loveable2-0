import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "bun:test";
import { PATTERNS, planPageDelivery, planPatternDelivery } from "../src/patterns";

const PATTERNS_DIR = path.resolve(import.meta.dir, "../patterns");
const IMPORT_SPECIFIER = /(?:from|import)\s+["']((?:\.{1,2}\/|@\/components\/patterns\/)[^"']+)["']/g;
const EXTENSIONS = [".ts", ".tsx", "/index.ts"];
const TARGET_PREFIX = "src/components/patterns/";

function isFile(absolutePath: string): boolean {
  try {
    return statSync(absolutePath).isFile();
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return false;
    throw error;
  }
}

function resolveTarget(fromTarget: string, specifier: string): string | undefined {
  const base = specifier.startsWith("@/components/patterns/")
    ? `${TARGET_PREFIX}${specifier.slice("@/components/patterns/".length)}`
    : path.posix.normalize(path.posix.join(path.posix.dirname(fromTarget), specifier));
  return EXTENSIONS.map((extension) => `${base}${extension}`).find((candidate) => isFile(path.join(PATTERNS_DIR, candidate.slice(TARGET_PREFIX.length))));
}

function missingImports(files: readonly { source: string; target: string }[]): string[] {
  const delivered = new Set(files.map((file) => file.target));
  return files.flatMap((file) => {
    const source = readFileSync(path.join(PATTERNS_DIR, file.source), "utf8");
    return [...source.matchAll(IMPORT_SPECIFIER)].flatMap((match) => {
      const specifier = match[1] ?? "";
      if (specifier.startsWith("@/components/ui/")) return [];
      const target = resolveTarget(file.target, specifier);
      return target && !delivered.has(target) ? [`${file.target} imports ${specifier} (${target}) which is not delivered`] : [];
    });
  });
}

describe("pattern delivery is complete", () => {
  for (const pattern of PATTERNS) {
    it(`${pattern.id}: every file it imports is delivered with it`, () => {
      expect(missingImports(planPatternDelivery([pattern.id]).files)).toEqual([]);
    });
  }

  it("the page renderer set is complete too", () => {
    expect(missingImports(planPageDelivery(PATTERNS.map((pattern) => pattern.id)).files)).toEqual([]);
  });
});
