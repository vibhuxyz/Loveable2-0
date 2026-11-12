import type { JsonObject, JsonValue } from "./types";

function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function mergeConfigPatch(current: JsonValue | undefined, patch: JsonValue): JsonValue {
  if (!isJsonObject(patch) || !isJsonObject(current)) return patch;
  const merged = new Map<string, JsonValue>(Object.entries(current));
  for (const [key, value] of Object.entries(patch)) {
    merged.set(key, mergeConfigPatch(current[key], value));
  }
  return Object.fromEntries(merged);
}
