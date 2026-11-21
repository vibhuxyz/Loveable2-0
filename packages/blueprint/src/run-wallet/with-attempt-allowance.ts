import type { AttemptWork, RunWallet } from "./types";
import type { GeneratedAttempt } from "orchestrator";

export async function withAttemptAllowance(wallet: RunWallet | undefined, work: AttemptWork): Promise<GeneratedAttempt> {
  if (!wallet) return work(undefined);
  const allowance = await wallet.openAttempt();
  if (!allowance) return { kind: "walletExhausted", costCredits: 0 };
  try {
    return await work(allowance.maxCostUsd);
  } finally {
    allowance.close();
  }
}
