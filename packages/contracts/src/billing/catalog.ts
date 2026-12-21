import type { PlanId } from "./plans";

export const INR_REFERENCE = { date: "2026-12-11", paisePerUsd: "9233" } as const;
const PAISE_PER_RUPEE = 100n;

function estimate(usd: bigint) {
  const paise = usd * BigInt(INR_REFERENCE.paisePerUsd);
  const rounded = (paise + PAISE_PER_RUPEE / 2n) / PAISE_PER_RUPEE;
  return { usd: usd.toString(), estimatedInr: rounded.toString() };
}

type Price = ReturnType<typeof estimate>;

export const PLAN_CATALOG = {
  FREE: { name: "Free", monthly: estimate(0n), annualPerMonth: null },
  GO: { name: "Go", monthly: estimate(5n), annualPerMonth: null },
  PRO: { name: "Standard", monthly: estimate(29n), annualPerMonth: estimate(20n) },
  MAX: { name: "Max", monthly: estimate(79n), annualPerMonth: estimate(45n) },
} as const satisfies Record<PlanId, { name: string; monthly: Price; annualPerMonth: Price | null }>;
