import { describe, expect, test } from "bun:test";
import { contentSha256 } from "../src/file-version";
import { z } from "zod";
import { runAgentLoop, type Tool } from "../src/loop";
import { FakeProvider } from "../src/providers/fake";
import { costCredits, priceFor } from "../src/providers/pricing";
import type { AgentEvent, Message } from "../src/types";
import type { Runtime } from "../src/runtime";

const noopRuntime: Runtime = {
  readFile: async () => "",
  writeFile: async () => {},
  writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
  listDir: async () => [],
  exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
};

const echoTool: Tool = {
  name: "echo",
  description: "returns whatever it's given",
  args: z.object({}),
  executionMode: "parallel",
  execute: async () => "ok",
};

async function run(
  provider: FakeProvider,
  budget: Partial<Parameters<typeof runAgentLoop>[0]["budget"]> = {},
) {
  const events: AgentEvent[] = [];
  const messages: Message[] = [{ role: "user", type: "text", content: "hi" }];
  const stopReason = await runAgentLoop({
    messages,
    tools: [echoTool],
    provider,
    runtime: noopRuntime,
    emit: async (e) => void events.push(e),
    budget: {
      maxIterations: 10,
      maxTokens: 100_000,
      maxCostUsd: 5,
      deadline: Date.now() + 60_000,
      ...budget,
    },
    signal: new AbortController().signal,
    sessionId: "s1",
    usagePurpose: "chat",
  });
  return { stopReason, events };
}

describe("usage accounting", () => {
  test("an unpriced model is not free — it falls back to its family's top price", () => {
    // A zero here would silently delete maxCostUsd for every model nobody
    // remembered to add to the table.
    expect(priceFor("gpt-9-not-released-yet").in).toBeGreaterThan(0);
    expect(priceFor("claude-not-in-table-yet").in).toBeGreaterThan(0);
    expect(priceFor("deepseek-not-in-table-yet").in).toBeGreaterThan(0);
    expect(costCredits("gpt-5.4-mini", { inputTokens: 1_000_000, outputTokens: 0 })).toBe(250_000);
    expect(costCredits("gpt-5.4-mini", { inputTokens: 0, outputTokens: 1_000_000 })).toBe(2_000_000);
  });

  test("a call is priced in whole credits, rounded up once", () => {
    expect(costCredits("gpt-5.4-mini", { inputTokens: 1, outputTokens: 0 })).toBe(1);
    expect(costCredits("gpt-5.4-mini", { inputTokens: 0, outputTokens: 0 })).toBe(0);
    expect(Number.isInteger(costCredits("deepseek-flash", { inputTokens: 12_345, outputTokens: 678, cachedInputTokens: 9_000 }))).toBe(true);
  });

  test("a provider that reports usage emits one usage event carrying a real cost", async () => {
    const provider = new FakeProvider(
      [
        {
          kind: "text",
          text: "done",
          usage: { inputTokens: 1000, outputTokens: 500 },
        },
      ],
      "gpt-5.4-mini",
    );
    const { events } = await run(provider);
    const usage = events.filter((e) => e.type === "usage");
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({
      model: "gpt-5.4-mini",
      inputTokens: 1000,
      outputTokens: 500,
      costCredits: costCredits("gpt-5.4-mini", { inputTokens: 1000, outputTokens: 500 }),
      purpose: "chat",
    });
  });

  test("a provider that reports no usage emits no usage event, and the run still ends", async () => {
    // FakeProvider's plain "text" turn is the silent-provider case. Cost
    // must degrade to unknown, never to a crash.
    const { stopReason, events } = await run(
      new FakeProvider([{ kind: "text", text: "done" }]),
    );
    expect(stopReason).toBe("completed");
    expect(events.some((e) => e.type === "usage")).toBe(false);
  });

  test("maxCostUsd is reachable — spend past the ceiling and the next turn never runs", async () => {
    const provider = new FakeProvider(
      [
        {
          kind: "toolCall",
          toolCallId: "c1",
          toolName: "echo",
          args: {},
          usage: { inputTokens: 1_000_000, outputTokens: 1_000_000 },
        },
        { kind: "text", text: "turn two should never happen" },
      ],
      "gpt-5.4-mini",
    );
    // Turn one costs 0.25 + 2.00 = $2.25, which is over this ceiling.
    const { stopReason } = await run(provider, { maxCostUsd: 1 });
    expect(stopReason).toBe("budgetExceeded");
  });

  test("reported usage is limited by cost, not by the token ceiling", async () => {
    const provider = new FakeProvider(
      [
        {
          kind: "toolCall",
          toolCallId: "c1",
          toolName: "echo",
          args: {},
          usage: { inputTokens: 500_000, outputTokens: 1_000 },
        },
        { kind: "text", text: "finished" },
      ],
      "gpt-5.4-mini",
    );
    const { stopReason } = await run(provider, { maxTokens: 100_000, maxCostUsd: 5 });
    expect(stopReason).toBe("completed");
  });
});
