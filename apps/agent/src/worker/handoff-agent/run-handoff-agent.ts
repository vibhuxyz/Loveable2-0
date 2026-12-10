import {
  HANDOFF_ENV_KEY,
  OpenAiProvider,
  runAgentLoop,
  specialistModel,
  type AgentEventSink,
  type Message,
  type Provider,
  type Runtime,
  type Tool,
} from "@repo/agent-core";
import type { EffortLevel, PlanId, StoredVerdictKind, VerificationResult } from "@repo/contracts";
import { saveAgentHandoff } from "@repo/db";
import { createLogger } from "@repo/logger";
import { worktreeChangeScope } from "../browser-scope";
import { publishStatus, type PersistFields } from "../persist";
import { DELEGATED_STATUS, FINISHED_STATUS, HANDOFF_DEADLINE_MS, HANDOFF_MAX_COST_USD, HANDOFF_MAX_ITERATIONS, HANDOFF_MAX_TOKENS } from "./constants";
import { lastCommitLine } from "./last-commit";
import { handoffPrompt } from "./prompt";
import { createSaveHandoffTool } from "./save-handoff-tool";
import { handoffMessage, parseHandoffSummary } from "./summary";

export interface HandoffInput {
  readonly projectId: string;
  readonly sessionId: string;
  readonly jobId: string;
  readonly verdict: StoredVerdictKind;
  readonly openItems: readonly string[];
  readonly sessionModel: string;
  readonly plan?: PlanId;
  readonly effort?: EffortLevel;
  readonly worktreeDir: string;
  readonly memory: string;
  readonly verifyResults: readonly VerificationResult[];
  readonly testingNotes: string;
  readonly provider?: Provider;
  readonly runtime: Runtime;
  readonly emit: AgentEventSink;
  readonly signal: AbortSignal;
  readonly persist: (fields: PersistFields) => Promise<unknown>;
  readonly publish?: (detail: string) => void;
  readonly save?: (content: string) => Promise<void>;
}

const log = createLogger("handoff-agent");

function handoffProvider(input: Pick<HandoffInput, "provider" | "sessionModel" | "plan" | "effort">): Provider {
  if (input.provider) return input.provider;
  const model = specialistModel({
    envKey: HANDOFF_ENV_KEY,
    sessionModel: input.sessionModel,
    profile: "handoff",
    plan: input.plan ?? "MAX",
    ...(input.effort !== undefined ? { effort: input.effort } : {}),
  });
  log.info("handoff agent model", { model, sessionModel: input.sessionModel });
  return new OpenAiProvider({ model });
}

function captureFinalText(forward: AgentEventSink): { emit: AgentEventSink; finalText: () => string } {
  let current = "";
  let finalText = "";
  const emit: AgentEventSink = (event) => {
    if (event.type === "text_delta") current += event.delta;
    if (event.type === "tool_call_start") current = "";
    if (event.type === "agent_end" && event.stopReason === "completed") finalText = current;
    return forward(event);
  };
  return { emit, finalText: () => finalText };
}

async function contextFor(input: HandoffInput): Promise<{ commit: string; changedPaths: readonly string[] }> {
  const [commit, scope] = await Promise.all([lastCommitLine(input.worktreeDir), worktreeChangeScope(input.worktreeDir)]);
  return { commit, changedPaths: scope?.changedPaths ?? [] };
}

async function askHandoff(input: HandoffInput, prompt: string, tool: Tool): Promise<string | undefined> {
  const messages: Message[] = [{ role: "user", type: "text", content: prompt }];
  const captured = captureFinalText(input.emit);
  const stopReason = await runAgentLoop({
    usagePurpose: "handoff",
    messages,
    tools: [tool],
    provider: handoffProvider(input),
    runtime: input.runtime,
    emit: captured.emit,
    budget: {
      maxIterations: HANDOFF_MAX_ITERATIONS,
      maxTokens: HANDOFF_MAX_TOKENS,
      maxCostUsd: HANDOFF_MAX_COST_USD,
      deadline: Date.now() + HANDOFF_DEADLINE_MS,
    },
    signal: input.signal,
    sessionId: input.sessionId,
  });
  return stopReason === "completed" ? captured.finalText() : undefined;
}

export async function runHandoffAgent(input: HandoffInput): Promise<void> {
  if (input.signal.aborted) return;
  const publish = input.publish ?? ((detail: string) => publishStatus(input.sessionId, "RUNNING", detail));
  publish(DELEGATED_STATUS);
  const context = await contextFor(input);
  const save = input.save ?? ((content: string) => saveAgentHandoff({ projectId: input.projectId, sessionId: input.sessionId, jobId: input.jobId, verdict: input.verdict, content }));
  const handoff = createSaveHandoffTool(save);
  const text = await askHandoff(input, handoffPrompt({
    memory: input.memory,
    verifyResults: input.verifyResults,
    verdict: input.verdict,
    openItems: input.openItems,
    testingNotes: input.testingNotes,
    commit: context.commit,
    changedPaths: context.changedPaths,
  }), handoff.tool);
  publish(FINISHED_STATUS);
  if (input.signal.aborted) return;
  const summary = text === undefined ? undefined : parseHandoffSummary(text);
  await input.persist({
    role: "assistant",
    type: "text",
    content: handoffMessage(handoff.saved(), summary),
    data: {
      transcriptOnly: true,
      handoff: true,
      delegation: "Handoff Agent",
      ...(summary ? { summaryTitle: summary.title, summaryBullets: [...summary.bullets], ...(summary.note ? { summaryNote: summary.note } : {}) } : {}),
    },
  });
}
