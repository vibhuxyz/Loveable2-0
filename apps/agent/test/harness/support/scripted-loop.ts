import { runAgentLoop, type Message, type Runtime, type Tool } from "@repo/agent-core";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import { StepProvider, type ProviderStep } from "../../support/step-provider";

export const HARNESS_BUDGET = () => ({ maxIterations: 30, maxTokens: 1_000_000, maxCostUsd: 1, deadline: Date.now() + 120_000 });

export interface ScriptedRun {
  readonly stopReason: string;
  readonly toolResults: readonly string[];
}

export async function runScripted(runtime: Runtime, steps: readonly ProviderStep[], tools: readonly Tool[] = guardTools(ALL_TOOLS).tools): Promise<ScriptedRun> {
  const messages: Message[] = [{ role: "user", type: "text", content: "scripted task" }];
  const stopReason = await runAgentLoop({
    messages,
    tools: [...tools],
    provider: new StepProvider(steps),
    runtime,
    emit: async () => {},
    budget: HARNESS_BUDGET(),
    signal: new AbortController().signal,
    sessionId: "harness",
    usagePurpose: "testing",
  });
  const toolResults = messages.flatMap((message) => (message.type === "toolResponse" ? [message.content] : []));
  return { stopReason, toolResults };
}
