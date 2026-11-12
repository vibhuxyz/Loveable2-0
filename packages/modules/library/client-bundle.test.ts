import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const LIBRARY_ROOT = import.meta.dir;
const IMPORT_LINE = /^import\s+(?!type\b)[^;]*?from\s+["']([^"']+)["'];?$/gm;
const SIDE_EFFECT_IMPORT = /^import\s+["']([^"']+)["'];?$/gm;
const FORBIDDEN = [/^@\/modules\/[a-z-]+\/core$/, /^@\/lib\//, /^@\/env$/, /^mongoose$/, /^next\/headers$/, /^node:/, /^bcryptjs$/, /(^|\/)settings$/, /(^|\/)models(\/|$)/, /(^|\/)services(\/|$)/];

function uiFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return uiFiles(full);
    return /\.(tsx?|ts)$/.test(entry.name) ? [full] : [];
  });
}

const uiDirectories = readdirSync(LIBRARY_ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => path.join(LIBRARY_ROOT, entry.name, "core", "ui"))
  .filter((directory) => {
    try {
      return readdirSync(directory).length > 0;
    } catch {
      return false;
    }
  });

describe("browser-side module code", () => {
  test("every module has a ui folder to check", () => {
    expect(uiDirectories.length).toBeGreaterThanOrEqual(5);
  });

  for (const directory of uiDirectories) {
    test(`${path.relative(LIBRARY_ROOT, directory)} imports nothing that only works on the server`, () => {
      const offenders: string[] = [];
      for (const file of uiFiles(directory)) {
        const source = readFileSync(file, "utf8");
        const specifiers = [...source.matchAll(IMPORT_LINE), ...source.matchAll(SIDE_EFFECT_IMPORT)].map((match) => match[1] ?? "");
        for (const specifier of specifiers) {
          if (FORBIDDEN.some((pattern) => pattern.test(specifier))) offenders.push(`${path.relative(LIBRARY_ROOT, file)} imports ${specifier}`);
        }
      }
      expect(offenders).toEqual([]);
    });
  }
});
