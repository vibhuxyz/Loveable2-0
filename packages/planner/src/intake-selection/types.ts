import type { OpenDecision } from "@repo/contracts";
import type { IntakeQuestion } from "../requirements";

export interface IntakeSelectionInput {
  readonly prompt: string;
  readonly complexity: number;
  readonly decisions: readonly OpenDecision[];
  readonly known: Readonly<Record<string, string>>;
  readonly catalog: readonly IntakeQuestion[];
  readonly answers: Readonly<Record<string, string>>;
}

export interface IntakeSelection {
  readonly questions: readonly IntakeQuestion[];
  readonly assumptions: readonly IntakeQuestion[];
}

export interface IntakeCandidate {
  readonly question: IntakeQuestion;
  readonly impact: OpenDecision["impact"];
}
