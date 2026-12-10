import { STRATEGY_LADDER } from "./constants";

export type Strategy = (typeof STRATEGY_LADDER)[number];

export interface PreviousAttempt {
  readonly remaining: readonly string[];
  readonly changes: string;
  readonly isRolledBack: boolean;
}

const GUIDANCE: Readonly<Record<Strategy, string>> = {
  targeted: "Strategy: reproduce the failure with the diagnostic tools, find the exact cause in the evidence, then make the smallest fix.",
  alternative: "Strategy: the previous fix did not work. Assume its hypothesis was wrong. Gather fresh evidence and try a different explanation.",
  widen: "Strategy: widen the scope. Trace the failing route through its API handler, data layer and environment, not just the page.",
};

export function strategyFor(attempt: number): Strategy {
  const index = Math.min(Math.max(attempt, 1), STRATEGY_LADDER.length) - 1;
  return STRATEGY_LADDER[index] ?? "widen";
}

export function strategyLines(strategy: Strategy, previous: PreviousAttempt | undefined): string[] {
  if (!previous) return [GUIDANCE[strategy]];
  const outcome = previous.isRolledBack ? "It made things worse and was rolled back." : "It did not clear these problems:";
  return [
    GUIDANCE[strategy],
    "",
    `The previous attempt failed. ${outcome}`,
    ...previous.remaining.map((item) => `- ${item}`),
    "",
    "What the previous attempt changed:",
    previous.changes,
  ];
}
