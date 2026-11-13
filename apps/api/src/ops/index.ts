import type { OpsOverview } from "@repo/contracts";
import { assembleOverview } from "./assemble";
import { emptyLoadedOps, isUnreachableDb } from "./empty";
import { probeHealth } from "./health";
import { loadOpsRows } from "./load";

export async function getOpsOverview(userId: string, now: Date): Promise<OpsOverview> {
  const health = await probeHealth();
  try {
    const loaded = await loadOpsRows(userId, now);
    return assembleOverview(loaded, health, now);
  } catch (error) {
    if (!isUnreachableDb(error)) throw error;
    return assembleOverview(emptyLoadedOps(), health, now);
  }
}

export { assembleOverview, percentile } from "./assemble";
