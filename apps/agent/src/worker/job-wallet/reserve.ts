import { AGENT_LOOP_LIMITS, usdToCredits } from "@repo/contracts";
import { ensureHold } from "@repo/db";

export interface JobWalletIds {
  readonly userId: string;
  readonly jobId: string;
}

export async function reserveForJob(ids: JobWalletIds): Promise<number> {
  const hold = await ensureHold({
    userId: ids.userId,
    jobId: ids.jobId,
    targetRemainingCredits: usdToCredits(AGENT_LOOP_LIMITS.maxCostUsd),
  });
  return hold.remainingCredits;
}
