import { AGENT_LOOP_LIMITS, usdToCredits } from "@repo/contracts";

const LOW_BALANCE_SHARE = 0.2;

export const LOW_BALANCE_CREDITS = usdToCredits(AGENT_LOOP_LIMITS.maxCostUsd) * LOW_BALANCE_SHARE;

export function isLowBalance(credits: number): boolean {
  return credits > 0 && credits < LOW_BALANCE_CREDITS;
}
