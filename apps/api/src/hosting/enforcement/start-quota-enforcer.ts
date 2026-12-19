import { log } from "../../log";
import { pruneIngestBatches } from "../usage";
import { enforceQuotas } from "./enforce-quotas";

const ENFORCE_INTERVAL_MS = 10 * 60 * 1000;

export interface QuotaEnforcer {
  stop(): void;
}

async function runOnce(signal: AbortSignal): Promise<void> {
  try {
    const now = new Date();
    const [summary, prunedBatches] = await Promise.all([enforceQuotas(now, signal), pruneIngestBatches(now)]);
    log.info("hosting quotas enforced", { ...summary, prunedBatches });
  } catch (error) {
    log.error("hosting quota enforcement failed", { err: error instanceof Error ? error.stack : String(error) });
  }
}

export function startQuotaEnforcer(): QuotaEnforcer {
  const controller = new AbortController();
  const tick = (): void => {
    runOnce(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setTimeout(tick, ENFORCE_INTERVAL_MS).unref();
      })
      .catch((error: unknown) => log.error("hosting quota scheduler stopped", { err: String(error) }));
  };
  tick();
  return { stop: () => controller.abort() };
}
