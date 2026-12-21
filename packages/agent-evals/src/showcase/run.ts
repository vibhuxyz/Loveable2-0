import { FakeProvider, LocalRuntime, runAgentLoop, type Tool } from "@repo/agent-core";
import { z } from "zod";
import type { Showcase } from "./cases";
import { evaluate } from "./evaluate";

const TOOL = "plan_site";
const TIMEOUT_MS = 5000;
const LIMITS = { maxIterations: 3, maxTokens: 8000, maxCostUsd: 1 };

type Evaluation = ReturnType<typeof evaluate>;

function planningTool(example: Showcase, record: (plan: Evaluation) => void): Tool {
  const args = z.strictObject({ prompt: z.literal(example.prompt) });
  return {
    name: TOOL,
    description: "Resolve the supplied website brief and return the page plan and evaluation.",
    args,
    executionMode: "sequential",
    execute: async (input) => {
      const plan = evaluate(example, args.parse(input).prompt);
      record(plan);
      return JSON.stringify(plan);
    },
  };
}

export async function runShowcase(example: Showcase, signal: AbortSignal) {
  const plans: Evaluation[] = [];
  const events: string[] = [];
  const outputs: string[] = [];
  const provider = new FakeProvider([
    { kind: "toolCall", toolName: TOOL, toolCallId: example.id, args: { prompt: example.prompt } },
    { kind: "text", text: "Planning complete." },
  ]);
  const stop = await runAgentLoop({
    provider, runtime: new LocalRuntime(example.id), sessionId: example.id,
    messages: [{ role: "user", type: "text", content: example.prompt }],
    tools: [planningTool(example, (plan) => plans.push(plan))], signal, usagePurpose: "build_task",
    budget: { ...LIMITS, deadline: Date.now() + TIMEOUT_MS },
    emit(event) {
      events.push(event.type);
      if (event.type === "tool_call_end") outputs.push(event.result);
    },
  });
  const result = plans[0];
  const loop = stop === "completed" && plans.length === 1 && outputs.length === 1 && outputs[0] === JSON.stringify(result)
    && !events.includes("tool_error");
  const checks = { ...result?.checks, loop };
  return { example, result, stop, checks, passed: Object.values(checks).every(Boolean) };
}
