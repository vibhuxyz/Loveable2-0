import type { MergeDependenciesResult } from "./types";

const DEPENDENCIES_KEY = "dependencies";
const JSON_INDENT = 2;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function mergePackageDependencies(source: string, dependencies: Readonly<Record<string, string>>): MergeDependenciesResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (error) {
    if (error instanceof SyntaxError) return { ok: false, reason: `package.json is not valid JSON: ${error.message}` };
    throw error;
  }
  if (!isRecord(parsed)) return { ok: false, reason: "package.json is not an object" };
  const current = parsed[DEPENDENCIES_KEY];
  if (current !== undefined && !isRecord(current)) return { ok: false, reason: "package.json dependencies is not an object" };
  const existing = current ?? {};
  const added = Object.keys(dependencies).filter((name) => !(name in existing)).sort();
  if (added.length === 0) return { ok: true, source, added };
  const merged = Object.fromEntries(
    Object.entries({ ...existing, ...Object.fromEntries(added.map((name) => [name, dependencies[name]])) }).sort(([left], [right]) =>
      left < right ? -1 : 1,
    ),
  );
  const next = JSON.stringify({ ...parsed, [DEPENDENCIES_KEY]: merged }, null, JSON_INDENT);
  return { ok: true, source: `${next}\n`, added };
}
