import { createHash } from "node:crypto";
import { log } from "../../log";
import { countPageViews, parseDrainBody } from "./drain";
import { recordPageViews } from "./record-page-views";

const MAX_LOGGED_UNKNOWN_IDS = 20;

export type IngestOutcome =
  | { ok: true; pageViews: number; isDuplicate: boolean }
  | { ok: false; message: string };

export async function ingestDrain(rawBody: Buffer): Promise<IngestOutcome> {
  const parsed = parseDrainBody(rawBody.toString("utf8"));
  if (!parsed.ok) return { ok: false, message: parsed.message };

  const { counts, skipped } = countPageViews(parsed.entries);
  const bodySha256 = createHash("sha256").update(rawBody).digest("hex");
  const recorded = await recordPageViews({ bodySha256, counts });
  const pageViews = counts.reduce((sum, count) => sum + count.pageViews, 0);
  if (recorded.kind === "duplicate-batch") {
    log.info("usage drain batch already recorded", { bodySha256 });
    return { ok: true, pageViews: 0, isDuplicate: true };
  }
  log.info("usage drain batch recorded", {
    entries: parsed.entries.length,
    pageViews,
    rows: recorded.rows,
    skipped,
    unknownVercelProjectIds: recorded.unknownVercelProjectIds.slice(0, MAX_LOGGED_UNKNOWN_IDS),
    unknownVercelProjectCount: recorded.unknownVercelProjectIds.length,
  });
  return { ok: true, pageViews, isDuplicate: false };
}
