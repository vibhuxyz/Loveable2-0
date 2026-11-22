import { isProviderCreditsDepleted, providerFor, type Provider } from "@repo/agent-core";
import { isConversationalMessage, type PromptAnalysis, type PromptQuestionsRequest } from "@repo/contracts";
import { analyzePrompt, type ParsedDecisions } from "@repo/decision-engine";
import { discoveryCandidates, selectIntakeQuestions, type IntakeQuestion } from "@repo/planner";
import type { z } from "zod";
import { log } from "../log";
import { projectHasBuiltApp } from "./has-built-app";
import { intakeAction, type IntakeAction } from "./intake-action";
import { INTAKE_PROGRESS, type IntakeProgress } from "./progress-steps";
import { recentMessageTexts } from "./recent-messages";
import { reusableAnalysis } from "./reusable-analysis";
import { replyToChat } from "./reply-to-chat";
import { withCreativeChoiceQuestions } from "./with-creative-choice-questions";

type IntakeRequest = z.infer<typeof PromptQuestionsRequest>;

const NO_DECISIONS: ParsedDecisions = { decisions: [], known: {}, skipped: [] };

interface AnalysisWithDecisions {
  analysis: PromptAnalysis;
  decisions: ParsedDecisions;
}

export interface IntakeRoundResult {
  questions: IntakeQuestion[];
  assumptions?: IntakeQuestion[];
  action: IntakeAction;
  reply?: string;
  analysis?: PromptAnalysis;
}

export interface IntakeProviders {
  questions: Provider;
  reply: Provider;
}

interface IntakeRoundInput {
  request: IntakeRequest;
  projectId: string | null;
  providers: IntakeProviders;
  onProgress: (progress: IntakeProgress) => void;
}

function canReplyInChat(request: IntakeRequest, projectId: string | null): boolean {
  return projectId !== null && !request.attachments?.length;
}

async function chatResult(prompt: string, provider: Provider): Promise<IntakeRoundResult> {
  const reply = await replyToChat(prompt, provider);
  if (reply.kind === "replied") return { questions: [], action: "reply", reply: reply.text };
  log.error("intake chat reply failed", { model: provider.model, message: reply.message });
  return { questions: [], action: "send" };
}

async function analyzeRequest(input: IntakeRoundInput): Promise<AnalysisWithDecisions> {
  const { request, projectId } = input;
  const provider = input.providers.questions;
  const ownedSessionId = projectId === null ? undefined : request.sessionId;
  const [hasBuiltApp, recentMessages] = await Promise.all([
    projectId === null ? false : projectHasBuiltApp(projectId),
    recentMessageTexts(ownedSessionId),
  ]);
  input.onProgress(INTAKE_PROGRESS.decidingPlan);
  const topics = discoveryCandidates(request.prompt).map(({ need, text }) => ({ need, text }));
  const { analysis, result, decisions } = await analyzePrompt(
    { prompt: request.prompt, hasBuiltApp, hasAttachments: Boolean(request.attachments?.length), recentMessages, topics },
    provider,
  );
  if (result.status === "provider_error") {
    log.error("intake analyze call failed", {
      model: provider.model,
      provider: providerFor(provider.model),
      providerCreditsDepleted: isProviderCreditsDepleted(result.errorMessage ?? ""),
      message: result.errorMessage,
    });
  }
  log.info("intake analysis", {
    intent: analysis.intent,
    path: analysis.suggestedPath,
    source: analysis.source,
    promptVersion: analysis.promptVersion,
    decisionCount: decisions.decisions.length,
    skippedDecisions: decisions.skipped.length,
  });
  return { analysis, decisions };
}

function questionsResult(input: IntakeRoundInput, found: AnalysisWithDecisions): IntakeRoundResult {
  const { request, onProgress } = input;
  const answers = request.answers ?? {};
  const selection = selectIntakeQuestions({
    prompt: request.prompt,
    complexity: found.analysis.complexity,
    decisions: found.decisions.decisions,
    known: found.decisions.known,
    catalog: discoveryCandidates(request.prompt, answers),
    answers,
  });
  const questions = withCreativeChoiceQuestions(selection.questions, request.answers);
  if (questions.length > 0) {
    onProgress({ tool: "questions", detail: `Chose ${questions.length} questions`, items: questions.map((question) => `${question.label} — ${question.text}`) });
  }
  return { questions, assumptions: [...selection.assumptions], action: "plan", analysis: found.analysis };
}

export async function runIntakeRound(input: IntakeRoundInput): Promise<IntakeRoundResult> {
  const { request, projectId, providers, onProgress } = input;
  const isChatAllowed = canReplyInChat(request, projectId);
  if (isChatAllowed && isConversationalMessage(request.prompt)) {
    onProgress(INTAKE_PROGRESS.writingReply);
    return chatResult(request.prompt, providers.reply);
  }
  onProgress(INTAKE_PROGRESS.checkingProject);
  const reused = await reusableAnalysis(request);
  const found: AnalysisWithDecisions = reused ? { analysis: reused, decisions: NO_DECISIONS } : await analyzeRequest(input);
  const { analysis } = found;
  const action = intakeAction(analysis.suggestedPath, { canReplyInChat: isChatAllowed });
  if (action === "reply") {
    onProgress(INTAKE_PROGRESS.writingReply);
    return chatResult(request.prompt, providers.reply);
  }
  if (action === "plan") return questionsResult(input, found);
  onProgress(INTAKE_PROGRESS.skippingQuestions);
  return { questions: [], action, analysis };
}
