const SCALES_MS = [1_000, 5_000, 15_000, 30_000, 60_000, 120_000, 300_000] as const;
const TICK_COUNT = 4;

export function chartScaleMs(maxMs: number): number {
  const scale = SCALES_MS.find((value) => maxMs <= value);
  if (scale) return scale;
  return Math.ceil(maxMs / 60_000) * 60_000;
}

export function chartTicks(scaleMs: number): number[] {
  return Array.from({ length: TICK_COUNT + 1 }, (_, index) => Math.round((scaleMs * index) / TICK_COUNT));
}
