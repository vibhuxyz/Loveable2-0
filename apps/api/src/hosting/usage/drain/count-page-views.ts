import { pageViewSkipReason } from "./classify-page-view";
import { DrainLogSchema, type DrainLog } from "./schema";
import type { CountResult, PageViewCount, SkipReason } from "./types";

export const MAX_ENTRIES_PER_BATCH = 50_000;
const ISO_DATE_LENGTH = 10;
const KEY_SEPARATOR = "\u0000";

function utcDay(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, ISO_DATE_LENGTH);
}

function requestKey(log: DrainLog): string {
  return `${log.projectId}${KEY_SEPARATOR}${log.requestId ?? log.id}`;
}

function bump<K>(map: Map<K, number>, key: K): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function toCounts(byProjectDay: ReadonlyMap<string, number>): PageViewCount[] {
  return [...byProjectDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, pageViews]) => {
      const [vercelProjectId = "", day = ""] = key.split(KEY_SEPARATOR);
      return { vercelProjectId, day, pageViews };
    });
}

export function countPageViews(entries: readonly unknown[]): CountResult {
  const skipped = new Map<SkipReason, number>();
  const seenRequests = new Set<string>();
  const byProjectDay = new Map<string, number>();
  const overflow = Math.max(0, entries.length - MAX_ENTRIES_PER_BATCH);
  if (overflow > 0) skipped.set("too-many-entries", overflow);

  for (const entry of entries.slice(0, MAX_ENTRIES_PER_BATCH)) {
    const parsed = DrainLogSchema.safeParse(entry);
    if (!parsed.success) {
      bump(skipped, "invalid-entry");
      continue;
    }
    const log = parsed.data;
    const reason = pageViewSkipReason(log) ?? (seenRequests.has(requestKey(log)) ? "duplicate-request" : null);
    if (reason) {
      bump(skipped, reason);
      continue;
    }
    seenRequests.add(requestKey(log));
    bump(byProjectDay, `${log.projectId}${KEY_SEPARATOR}${utcDay(log.proxy?.timestamp ?? log.timestamp)}`);
  }
  return { counts: toCounts(byProjectDay), skipped: Object.fromEntries(skipped) };
}
