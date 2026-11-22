import { z } from "zod";
import { OPEN_DECISION_IMPACTS, OPEN_DECISION_LIMITS } from "./constants";

const LIMITS = OPEN_DECISION_LIMITS;

export const OpenDecisionSchema = z
  .object({
    need: z.string().min(1).max(LIMITS.maxNeedChars),
    label: z.string().min(1).max(LIMITS.maxLabelChars),
    text: z.string().min(1).max(LIMITS.maxTextChars),
    options: z.array(z.string().min(1).max(LIMITS.maxOptionChars)).min(LIMITS.minOptions).max(LIMITS.maxOptions),
    defaultOptionIndex: z.number().int().min(0),
    impact: z.enum(OPEN_DECISION_IMPACTS),
  })
  .refine((decision) => decision.defaultOptionIndex < decision.options.length, {
    message: "defaultOptionIndex must point at an option",
    path: ["defaultOptionIndex"],
  });

export type OpenDecision = z.infer<typeof OpenDecisionSchema>;
