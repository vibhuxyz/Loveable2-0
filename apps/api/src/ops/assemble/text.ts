import { MAX_DETAIL_CHARS } from "../constants";

export function capText(value: string, maxChars: number = MAX_DETAIL_CHARS): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars - 1)}…`;
}

export function shortId(id: string): string {
  return id.slice(-6);
}

export function flattenDetails(data: unknown): string {
  if (data == null) return "";
  if (typeof data === "string") return capText(data);
  if (typeof data === "number" || typeof data === "boolean") return capText(String(data));
  if (typeof data !== "object") return "";
  if (Array.isArray(data)) return capText(data.map(flattenScalar).join(", "));
  const entries = Object.entries(data as Record<string, unknown>).slice(0, 8);
  return capText(entries.map(([key, value]) => `${key}=${flattenScalar(value)}`).join(" "));
}

function flattenScalar(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return typeof value;
}
