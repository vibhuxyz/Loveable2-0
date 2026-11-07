import type { Page, Request } from "playwright-core";
import { MAX_EVENTS } from "./constants";
import { redactUrl } from "./redact";
import type { ConsoleEntry, NetworkEntry } from "./types";

const ERROR_LEVELS = new Set(["error", "pageerror"]);
const HTTP_ERROR_STATUS = 400;

export interface PageEvents {
  consoleEntries(options: { readonly errorsOnly: boolean }): readonly ConsoleEntry[];
  networkEntries(options: { readonly failedOnly: boolean }): readonly NetworkEntry[];
  readonly errorCount: () => number;
}

function pushCapped<T>(list: T[], item: T): void {
  list.push(item);
  if (list.length > MAX_EVENTS) list.shift();
}

function isFailedEntry(entry: NetworkEntry): boolean {
  return entry.failure !== undefined || (entry.status !== null && entry.status >= HTTP_ERROR_STATUS);
}

export function trackPageEvents(page: Page): PageEvents {
  const consoleLog: ConsoleEntry[] = [];
  const network = new Map<Request, NetworkEntry>();
  let errorTotal = 0;

  const record = (level: string, text: string): void => {
    if (ERROR_LEVELS.has(level)) errorTotal += 1;
    pushCapped(consoleLog, { level, text: text.slice(0, 500) });
  };
  page.on("console", (message) => record(message.type(), message.text()));
  page.on("pageerror", (error) => record("pageerror", error.message));
  page.on("request", (request) => {
    if (network.size >= MAX_EVENTS) {
      const oldest = network.keys().next();
      if (!oldest.done) network.delete(oldest.value);
    }
    network.set(request, {
      method: request.method(),
      url: redactUrl(request.url()),
      resourceType: request.resourceType(),
      status: null,
    });
  });
  page.on("response", (response) => {
    const entry = network.get(response.request());
    if (entry) network.set(response.request(), { ...entry, status: response.status() });
  });
  page.on("requestfailed", (request) => {
    const entry = network.get(request);
    if (entry) network.set(request, { ...entry, failure: request.failure()?.errorText ?? "request failed" });
  });

  return {
    consoleEntries: ({ errorsOnly }) => (errorsOnly ? consoleLog.filter((entry) => ERROR_LEVELS.has(entry.level)) : [...consoleLog]),
    networkEntries: ({ failedOnly }) => {
      const entries = [...network.values()];
      return failedOnly ? entries.filter(isFailedEntry) : entries;
    },
    errorCount: () => errorTotal,
  };
}
