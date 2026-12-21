import type { OpenDecision } from "@repo/contracts";
import { groundedKnownNeeds } from "../requirements";
import type { IntakeQuestion } from "../requirements";
import { discoveryCandidates, extractFacts } from "../discovery";
import { MAX_ASSUMPTIONS, MAX_INTAKE_QUESTIONS, MAX_ORDER_INTAKE_QUESTIONS } from "./constants";
import { asAssumption, buildCandidates } from "./candidates";
import { isSimpleRequest } from "./is-simple-request";
import { canBeAssumed, isMustAsk, isRequired } from "./must-ask";
import type { IntakeCandidate, IntakeSelection, IntakeSelectionInput } from "./types";

function isAnswerRound(answers: Readonly<Record<string, string>>): boolean {
  return Object.keys(answers).length > 0;
}

function withoutKnown(
  catalog: readonly IntakeQuestion[],
  knownNeeds: ReadonlySet<string>,
): IntakeQuestion[] {
  return catalog.filter((question) => question.inputType === "contacts" || !knownNeeds.has(question.need));
}

function answerRoundQuestions(prompt: string, pool: readonly IntakeQuestion[]): IntakeQuestion[] {
  const firstRoundNeeds = new Set(discoveryCandidates(prompt).map((question) => question.need));
  return pool.filter((question) => isRequired(question) && !firstRoundNeeds.has(question.need));
}

function questionCap(pool: readonly IntakeQuestion[]): number {
  return pool.some(isMustAsk) ? MAX_ORDER_INTAKE_QUESTIONS : MAX_INTAKE_QUESTIONS;
}

function isAsked(candidate: IntakeCandidate, isSimple: boolean): boolean {
  const { question, impact } = candidate;
  if (isMustAsk(question)) return true;
  if (!canBeAssumed(question)) return isRequired(question);
  return !isSimple && impact === "high";
}

function toAssumptions(candidates: readonly IntakeCandidate[]): IntakeQuestion[] {
  return candidates
    .map((candidate) => candidate.question)
    .filter(canBeAssumed)
    .slice(0, MAX_ASSUMPTIONS)
    .map(asAssumption);
}

function selectFromCandidates(input: {
  readonly pool: readonly IntakeQuestion[];
  readonly decisions: readonly OpenDecision[];
  readonly isSimple: boolean;
}): IntakeSelection {
  const { pool, decisions, isSimple } = input;
  const candidates = buildCandidates(pool, decisions);
  const asked = candidates.filter((candidate) => isAsked(candidate, isSimple));
  const cap = questionCap(pool);
  const kept = new Set(asked.slice(0, cap));
  return {
    questions: [...kept].map((candidate) => candidate.question),
    assumptions: toAssumptions(candidates.filter((candidate) => !kept.has(candidate))),
  };
}

function catalogFallback(pool: readonly IntakeQuestion[]): IntakeSelection {
  const required = pool.filter(isRequired);
  const optional = pool.filter((question) => !isRequired(question));
  return {
    questions: required.slice(0, MAX_ORDER_INTAKE_QUESTIONS),
    assumptions: toAssumptions(optional.map((question) => ({ question, impact: "low" }))),
  };
}

export function selectIntakeQuestions(input: IntakeSelectionInput): IntakeSelection {
  const knownNeeds = new Set(groundedKnownNeeds(input.known, input.prompt));
  const facts = extractFacts(input.prompt, input.answers);
  if (facts.business) {
    for (const need of Object.keys(facts.answered)) knownNeeds.add(need);
    knownNeeds.add("image-choice");
    knownNeeds.add("design-choice");
  }
  const pool = withoutKnown(input.catalog, knownNeeds);
  const decisions = input.decisions.filter((decision) => !knownNeeds.has(decision.need));
  if (isAnswerRound(input.answers)) return { questions: answerRoundQuestions(input.prompt, pool), assumptions: [] };
  const isSimple = isSimpleRequest(input.prompt, input.complexity);
  if (!isSimple && decisions.length === 0) return catalogFallback(pool);
  return selectFromCandidates({ decisions, isSimple, pool });
}
