import { ESTIMATE_SAFETY_FACTOR, FALLBACK_TASK_ESTIMATE_CREDITS, MIN_SAMPLES_PER_TYPE } from "./constants";

export interface TypeCostStats {
  readonly averageCredits: number;
  readonly samples: number;
}

export function estimateCostCredits(statsByType: ReadonlyMap<string, TypeCostStats>, taskType: string | undefined): number {
  const stats = taskType === undefined ? undefined : statsByType.get(taskType);
  if (!stats || stats.samples < MIN_SAMPLES_PER_TYPE) return FALLBACK_TASK_ESTIMATE_CREDITS;
  return Math.ceil(stats.averageCredits * ESTIMATE_SAFETY_FACTOR);
}

export function summarizeCosts(attempts: readonly { type: string; costCredits: number }[]): Map<string, TypeCostStats> {
  const totals = new Map<string, { totalCredits: number; samples: number }>();
  for (const { type, costCredits } of attempts) {
    const entry = totals.get(type) ?? { totalCredits: 0, samples: 0 };
    totals.set(type, { totalCredits: entry.totalCredits + costCredits, samples: entry.samples + 1 });
  }
  return new Map([...totals].map(([type, { totalCredits, samples }]) => [type, { averageCredits: totalCredits / samples, samples }]));
}
