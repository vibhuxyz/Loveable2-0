import { ESTIMATE_SAFETY_FACTOR, FALLBACK_TASK_ESTIMATE_CENTS, MIN_SAMPLES_PER_TYPE } from "./constants";

export interface TypeCostStats {
  readonly averageCents: number;
  readonly samples: number;
}

export function estimateCostCents(statsByType: ReadonlyMap<string, TypeCostStats>, taskType: string | undefined): number {
  const stats = taskType === undefined ? undefined : statsByType.get(taskType);
  if (!stats || stats.samples < MIN_SAMPLES_PER_TYPE) return FALLBACK_TASK_ESTIMATE_CENTS;
  return Math.ceil(stats.averageCents * ESTIMATE_SAFETY_FACTOR);
}

export function summarizeCosts(attempts: readonly { type: string; costUsd: number }[], centsPerUsd: number): Map<string, TypeCostStats> {
  const totals = new Map<string, { totalCents: number; samples: number }>();
  for (const { type, costUsd } of attempts) {
    const entry = totals.get(type) ?? { totalCents: 0, samples: 0 };
    totals.set(type, { totalCents: entry.totalCents + costUsd * centsPerUsd, samples: entry.samples + 1 });
  }
  return new Map([...totals].map(([type, { totalCents, samples }]) => [type, { averageCents: totalCents / samples, samples }]));
}
