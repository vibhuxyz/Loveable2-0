import { ensureHold, holdRemainingCredits } from "@repo/db";
import type { WalletPorts } from "./types";

export function dbWalletPorts(options: { userId: string; jobId: string }): WalletPorts {
  const { userId, jobId } = options;
  return {
    async ensureHoldCredits(targetRemainingCredits) {
      const hold = await ensureHold({ userId, jobId, targetRemainingCredits });
      return hold.remainingCredits;
    },
    remainingHoldCredits: () => holdRemainingCredits(jobId),
  };
}
