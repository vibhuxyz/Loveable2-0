import { OpenAiProvider, buildSystemPrompt, runAgentLoop, type AgentEventSink, type Provider, type Runtime } from "@repo/agent-core";
import type { EffortLevel, PlanId } from "@repo/contracts";
import { ALL_TOOLS } from "@repo/tools";
import type { GeneratedAttempt } from "orchestrator";
import { finishAttempt, providerChain, taskBudget, trackAttempt } from "../task-run";
import { withAttemptAllowance, type RunWallet } from "../run-wallet";
import { MODULE_AGENT_TOOL_NAMES } from "./constants";

export interface ModuleAgentOptions {
  readonly sessionId: string;
  readonly model: string;
  readonly plan: PlanId;
  readonly runtime: Runtime;
  readonly signal: AbortSignal;
  readonly providers?: readonly Provider[];
  readonly conversationEmit?: AgentEventSink;
  readonly effort?: EffortLevel;
  readonly wallet?: RunWallet;
}

export function runModuleAgent(options: ModuleAgentOptions, prompt: string): Promise<GeneratedAttempt> {
  return withAttemptAllowance(options.wallet, (ceilingUsd) => runModuleLoop(options, prompt, ceilingUsd));
}

async function runModuleLoop(options: ModuleAgentOptions, prompt: string, ceilingUsd: number | undefined): Promise<GeneratedAttempt> {
  const { runtime } = options;
  const systemPrompt = await buildSystemPrompt(runtime, { includeFileTree: false, includeReference: false, includeUiPrimitives: false });
  const { emit, totals } = trackAttempt(options.conversationEmit);
  const [primary, ...fallback] = options.providers ?? providerChain(options.model, options.plan);
  const stopReason = await runAgentLoop({
    usagePurpose: "build_task",
    messages: [
      { role: "user", type: "text", content: systemPrompt },
      { role: "user", type: "text", content: prompt },
    ],
    tools: ALL_TOOLS.filter((tool) => MODULE_AGENT_TOOL_NAMES.includes(tool.name)),
    provider: primary ?? new OpenAiProvider({ model: options.model }),
    fallbackProviders: fallback,
    runtime,
    emit,
    budget: taskBudget(Date.now(), options.effort, ceilingUsd),
    signal: options.signal,
    sessionId: options.sessionId,
  });
  const attempt = finishAttempt(stopReason, totals);
  return attempt.kind === "completed" ? { ...attempt, writtenPaths: [...new Set(attempt.writtenPaths ?? [])].sort() } : attempt;
}
