import type { GeneratedAttempt } from "orchestrator";

export interface AttemptAllowance {
  readonly maxCostUsd: number;
  close(): void;
}

export interface RunWallet {
  remainingCents(): Promise<number>;
  openAttempt(): Promise<AttemptAllowance | undefined>;
}

export interface WalletPorts {
  ensureHoldCredits(targetRemainingCredits: number): Promise<number>;
  remainingHoldCredits(): Promise<number>;
}

export type AttemptWork = (maxCostUsd: number | undefined) => Promise<GeneratedAttempt>;
