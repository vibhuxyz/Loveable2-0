import type { OpenDecision } from "@repo/contracts";

export interface SkippedDecision {
  readonly index: number;
  readonly reason: string;
}

export interface ParsedDecisions {
  readonly decisions: readonly OpenDecision[];
  readonly known: Readonly<Record<string, string>>;
  readonly skipped: readonly SkippedDecision[];
}
