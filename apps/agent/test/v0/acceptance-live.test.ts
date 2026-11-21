import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { OpenAiProvider, buildSystemPrompt, runAgentLoop, type AgentEvent, type Message } from "@repo/agent-core";
import { creditsToUsd } from "@repo/contracts";
import { ALL_TOOLS } from "@repo/tools";
import { PROVIDER_KINDS, openSandbox, type LiveSandbox } from "./fixture";

const MODEL = process.env.V0_MODEL ?? "gemini-3.1-flash-lite";
const PROMPT = "read package.json, then add a `clean` script to it";
const ESTIMATED_INPUT_TOKENS_PER_RUN = 60_000;
const ESTIMATED_OUTPUT_TOKENS_PER_RUN = 2_000;
const BUDGET = { maxIterations: 10, maxTokens: 150_000, maxCostUsd: 0.05 };
const TOTAL_COST_CAP_USD = 0.1;
const RUN_DEADLINE_MS = 3 * 60_000;
const TEST_TIMEOUT_MS = RUN_DEADLINE_MS + 60_000;
const EVIDENCE_DIRECTORY = resolve(import.meta.dir, "results");

interface RunEvidence {
  readonly provider: string;
  readonly model: string;
  readonly stopReason: string;
  readonly toolSequence: readonly string[];
  readonly errors: readonly string[];
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
  readonly estimatedInputTokens: number;
  readonly estimatedOutputTokens: number;
  readonly packageJson: unknown;
}

let spentUsd = 0;
const evidence: RunEvidence[] = [];

async function runPrompt(sandbox: LiveSandbox): Promise<RunEvidence> {
  const events: AgentEvent[] = [];
  const systemPrompt = await buildSystemPrompt(sandbox.runtime);
  const messages: Message[] = [{ role: "user", type: "text", content: `${systemPrompt}\n\n---\n\n${PROMPT}` }];
  const stopReason = await runAgentLoop({
    messages, tools: ALL_TOOLS, provider: new OpenAiProvider({ model: MODEL }), runtime: sandbox.runtime,
    emit: (event) => { events.push(event); },
    budget: { ...BUDGET, deadline: Date.now() + RUN_DEADLINE_MS },
    signal: new AbortController().signal, sessionId: `v0-acceptance-${sandbox.kind}`,
    usagePurpose: "build_task",
  });
  const usage = events.flatMap((event) => (event.type === "usage" ? [event] : []));
  const read = await sandbox.client.readFile("package.json");
  return {
    provider: sandbox.kind, model: MODEL, stopReason,
    toolSequence: events.flatMap((event) => (event.type === "tool_call_start" ? [event.toolName] : [])),
    errors: events.flatMap((event) => (event.type === "error" ? [event.message.slice(0, 300)] : [])),
    inputTokens: usage.reduce((sum, event) => sum + event.inputTokens, 0),
    outputTokens: usage.reduce((sum, event) => sum + event.outputTokens, 0),
    costUsd: creditsToUsd(usage.reduce((sum, event) => sum + event.costCredits, 0)),
    estimatedInputTokens: ESTIMATED_INPUT_TOKENS_PER_RUN, estimatedOutputTokens: ESTIMATED_OUTPUT_TOKENS_PER_RUN,
    packageJson: JSON.parse(read.content),
  };
}

describe.skipIf(!process.env.V0_LIVE_MODEL)("V0 acceptance: two chained tool calls, unattended, on each sandbox provider", () => {
  afterAll(() => {
    mkdirSync(EVIDENCE_DIRECTORY, { recursive: true });
    writeFileSync(resolve(EVIDENCE_DIRECTORY, "acceptance.json"), JSON.stringify({ evidence, totalCostUsd: spentUsd }, null, 2));
  });

  describe.each(PROVIDER_KINDS)("SANDBOX_PROVIDER=%s", (kind) => {
    let sandbox: LiveSandbox;
    beforeAll(async () => { sandbox = await openSandbox(kind); }, TEST_TIMEOUT_MS);
    afterAll(async () => { await sandbox.dispose(); });

    it("reads package.json, then edits it, with no human input between the calls", async () => {
      expect(spentUsd, "total budget already exhausted").toBeLessThan(TOTAL_COST_CAP_USD);
      const run = await runPrompt(sandbox);
      spentUsd += run.costUsd;
      evidence.push(run);
      const readIndex = run.toolSequence.indexOf("read_file");
      const editIndex = run.toolSequence.findIndex((name) => name === "edit_file" || name === "write_file");
      expect(run.stopReason, `errors: ${run.errors.join(" | ")}`).toBe("completed");
      expect(readIndex, `tools used: ${run.toolSequence.join(", ")}`).toBeGreaterThanOrEqual(0);
      expect(editIndex).toBeGreaterThan(readIndex);
      const scripts = (run.packageJson as { scripts?: Record<string, string> }).scripts ?? {};
      expect(typeof scripts.clean).toBe("string");
      expect(scripts.build).toBe("echo build");
      expect(run.costUsd).toBeLessThanOrEqual(BUDGET.maxCostUsd);
    }, TEST_TIMEOUT_MS);
  });

  it("stayed inside the bounded total budget", () => {
    expect(spentUsd).toBeLessThanOrEqual(TOTAL_COST_CAP_USD);
  });
});
