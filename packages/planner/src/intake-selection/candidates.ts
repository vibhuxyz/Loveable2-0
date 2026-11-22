import type { OpenDecision } from "@repo/contracts";
import type { IntakeQuestion } from "../requirements";
import type { IntakeCandidate } from "./types";

function decisionQuestion(decision: OpenDecision): IntakeQuestion {
  return {
    need: decision.need,
    text: decision.text,
    label: decision.label,
    options: decision.options,
    defaultOptionIndex: decision.defaultOptionIndex,
    inputType: "single",
    importance: "required",
  };
}

export function buildCandidates(
  pool: readonly IntakeQuestion[],
  decisions: readonly OpenDecision[],
): IntakeCandidate[] {
  const impactByNeed = new Map(decisions.map((decision) => [decision.need, decision.impact]));
  const poolNeeds = new Set(pool.map((question) => question.need));
  const fromCatalog = pool.map((question) => ({ question, impact: impactByNeed.get(question.need) ?? "low" }));
  const fromModel = decisions
    .filter((decision) => !poolNeeds.has(decision.need))
    .map((decision) => ({ question: decisionQuestion(decision), impact: decision.impact }));
  return [...fromCatalog, ...fromModel];
}

export function asAssumption(question: IntakeQuestion): IntakeQuestion {
  return { ...question, importance: "optional" };
}
