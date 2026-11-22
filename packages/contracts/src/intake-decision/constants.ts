export const OPEN_DECISION_IMPACTS = ["high", "low"] as const;

export const OPEN_DECISION_LIMITS = {
  maxDecisions: 8,
  minOptions: 2,
  maxOptions: 4,
  maxNeedChars: 40,
  maxLabelChars: 40,
  maxTextChars: 240,
  maxOptionChars: 60,
  maxKnownFacts: 8,
  maxKnownValueChars: 240,
} as const;
