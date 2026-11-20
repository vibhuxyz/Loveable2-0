import { creditsToCents, creditsToUsd, usdToCredits } from "@repo/contracts";
import { MIN_ATTEMPT_USD, RUN_HOLD_TARGET_USD } from "./constants";
import type { RunWallet, WalletPorts } from "./types";

export function createRunWallet(options: { ports: WalletPorts; taskCapUsd: number }): RunWallet {
  const { ports, taskCapUsd } = options;
  const holdTargetCredits = usdToCredits(RUN_HOLD_TARGET_USD);
  let outstandingUsd = 0;

  return {
    async remainingCents() {
      return creditsToCents(await ports.ensureHoldCredits(holdTargetCredits));
    },
    async openAttempt() {
      const remainingUsd = creditsToUsd(await ports.ensureHoldCredits(holdTargetCredits));
      const maxCostUsd = Math.min(taskCapUsd, remainingUsd - outstandingUsd);
      if (maxCostUsd < MIN_ATTEMPT_USD) return undefined;
      outstandingUsd += maxCostUsd;
      let isClosed = false;
      return {
        maxCostUsd,
        close() {
          if (isClosed) return;
          isClosed = true;
          outstandingUsd -= maxCostUsd;
        },
      };
    },
  };
}
