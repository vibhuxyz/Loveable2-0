import { FORBIDDEN_PATCH_KEYS, MAX_PATCH_DEPTH } from "./constants";
import type { JsonValue } from "./types";

export interface PatchProblem {
  readonly path: string;
  readonly message: string;
}

type PatchEntry = readonly [key: string | number, value: JsonValue];

function entriesOf(value: object): readonly PatchEntry[] {
  if (Array.isArray(value)) return value.map((item, index): PatchEntry => [index, item]);
  return Object.entries(value);
}

function joinPath(parent: string, key: string | number): string {
  if (typeof key === "number") return `${parent}[${key}]`;
  return parent ? `${parent}.${key}` : key;
}

function inspectValue(value: JsonValue, path: string, depth: number): PatchProblem | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  if (depth > MAX_PATCH_DEPTH) {
    return { path, message: `Nesting is deeper than ${MAX_PATCH_DEPTH} levels` };
  }
  for (const [key, child] of entriesOf(value)) {
    const childPath = joinPath(path, key);
    if (typeof key === "string" && FORBIDDEN_PATCH_KEYS.has(key)) {
      return { path: childPath, message: `Key "${key}" is not allowed` };
    }
    const problem = inspectValue(child, childPath, depth + 1);
    if (problem) return problem;
  }
  return undefined;
}

export function inspectPatch(patch: JsonValue): PatchProblem | undefined {
  return inspectValue(patch, "", 0);
}
