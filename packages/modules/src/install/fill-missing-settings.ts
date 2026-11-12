import type { JsonValue } from "../update-config";

export interface FilledSettings {
  readonly value: JsonValue;
  readonly added: readonly string[];
}

function isObject(value: JsonValue | undefined): value is { readonly [key: string]: JsonValue } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fill(current: JsonValue, defaults: JsonValue, path: string): FilledSettings {
  if (!isObject(current) || !isObject(defaults)) return { value: current, added: [] };
  const merged = new Map<string, JsonValue>(Object.entries(current));
  const added: string[] = [];
  for (const [key, defaultValue] of Object.entries(defaults)) {
    const childPath = path ? `${path}.${key}` : key;
    const existing = current[key];
    if (existing === undefined) {
      merged.set(key, defaultValue);
      added.push(childPath);
      continue;
    }
    const nested = fill(existing, defaultValue, childPath);
    merged.set(key, nested.value);
    added.push(...nested.added);
  }
  return { value: Object.fromEntries(merged), added };
}

export function fillMissingSettings(current: JsonValue, defaults: JsonValue): FilledSettings {
  return fill(current, defaults, "");
}
