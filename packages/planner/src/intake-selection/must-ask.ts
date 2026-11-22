import type { IntakeQuestion } from "../requirements";
import { MIN_ASSUMABLE_OPTIONS, MUST_ASK_NEEDS } from "./constants";

export function isMustAsk(question: Pick<IntakeQuestion, "need">): boolean {
  return MUST_ASK_NEEDS.has(question.need);
}

export function canBeAssumed(question: Pick<IntakeQuestion, "inputType" | "options">): boolean {
  const isChoice = question.inputType === undefined || question.inputType === "single" || question.inputType === "multiple";
  return isChoice && question.options.length >= MIN_ASSUMABLE_OPTIONS;
}

export function isRequired(question: Pick<IntakeQuestion, "importance">): boolean {
  return question.importance !== "optional";
}
