import type { PromptAnalysis, PromptQuestionsRequest } from "@repo/contracts";
import type { z } from "zod";
import { analysisForPrompt } from "./analysis-for-prompt";

type IntakeRequest = z.infer<typeof PromptQuestionsRequest>;

export async function reusableAnalysis(request: IntakeRequest): Promise<PromptAnalysis | undefined> {
  const isAnswerRound = Object.keys(request.answers ?? {}).length > 0;
  if (!isAnswerRound) return undefined;
  const fresh = await analysisForPrompt(request.analysis, { prompt: request.prompt, hasPlanFeedback: false });
  return fresh?.suggestedPath === "plan" ? fresh : undefined;
}
