import type { ActionReport, ConsoleEntry, FailureCode, NetworkEntry, Outcome } from "../controller";
import { wrapUntrusted } from "@repo/tools";
import { MAX_ENTRY_CHARS, MAX_LISTED_ENTRIES, MAX_RESULT_CHARS } from "./constants";

const CLOSING_TAG = "</tool_result>";
const FAILURE_HINTS: Readonly<Record<FailureCode, string>> = {
  "invalid-ref": "Use a reference exactly as listed by browser_read_page.",
  "stale-ref": "The page changed. Call browser_read_page and use the new references.",
  "blocked-origin": "Only the app under test can be opened. Do not retry this URL.",
  timeout: "The action did not complete. Re-read the page before trying again; this may be a real defect.",
  "not-found": "The element was not found. Re-read the page.",
  failed: "The action failed. Re-read the page before deciding what to do.",
  "budget-exhausted": "No more browser actions are available. Finish with what you have observed.",
  closed: "The browser is closed. Finish with what you have observed.",
};

export function wrapBrowserResult(text: string): string {
  const bounded = text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}\n(+${text.length - MAX_RESULT_CHARS} more characters)` : text;
  return wrapUntrusted("browser", bounded.replaceAll(CLOSING_TAG, "<\\/tool_result>"));
}

function fileName(filePath: string): string {
  return filePath.split(/[\\/]/).at(-1) ?? filePath;
}

export function describeFailure(code: FailureCode, message: string): string {
  return `FAILED (${code}): ${message}\n${FAILURE_HINTS[code]}`;
}

export function formatAction(outcome: Outcome<ActionReport>): string {
  if (!outcome.ok) return wrapBrowserResult(describeFailure(outcome.code, outcome.message));
  const { message, title, url, newErrors, blocked, screenshots } = outcome.value;
  const lines = [`OK: ${message}`, `Now at "${title}" ${url}`, `New console/page errors during this action: ${newErrors}`];
  if (blocked.length > 0) lines.push(`Blocked requests: ${blocked.slice(0, 5).join("; ")}`);
  if (screenshots.length > 0) lines.push(`Screenshots saved: ${screenshots.map(fileName).join(", ")}`);
  return wrapBrowserResult(lines.join("\n"));
}

export function formatText(outcome: Outcome<string>): string {
  return wrapBrowserResult(outcome.ok ? outcome.value : describeFailure(outcome.code, outcome.message));
}

export function formatScreenshot(outcome: Outcome<string>): string {
  if (!outcome.ok) return formatText(outcome);
  return wrapBrowserResult(`OK: screenshot saved as ${fileName(outcome.value)}. Use browser_read_page for the page contents; the image itself is not shown to you.`);
}

function capped<T>(entries: readonly T[], render: (entry: T) => string): string {
  const shown = entries.slice(-MAX_LISTED_ENTRIES).map((entry) => render(entry).slice(0, MAX_ENTRY_CHARS));
  const hidden = entries.length - shown.length;
  return hidden > 0 ? `(${hidden} earlier not shown)\n${shown.join("\n")}` : shown.join("\n");
}

export function formatConsole(entries: readonly ConsoleEntry[]): string {
  return wrapBrowserResult(entries.length === 0 ? "No matching console messages." : capped(entries, (entry) => `[${entry.level}] ${entry.text}`));
}

export function formatNetwork(entries: readonly NetworkEntry[]): string {
  const render = (entry: NetworkEntry): string => `${entry.method} ${entry.url} -> ${entry.failure ?? entry.status ?? "pending"}`;
  return wrapBrowserResult(entries.length === 0 ? "No matching network requests." : capped(entries, render));
}
