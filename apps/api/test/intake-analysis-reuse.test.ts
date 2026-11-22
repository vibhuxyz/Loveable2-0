import { describe, expect, it } from "bun:test";
import { FakeProvider, type Provider } from "@repo/agent-core";
import type { PromptAnalysis } from "@repo/contracts";
import { runIntakeRound } from "../src/intake";

const PROMPT = "build me a todo app";
const CREATE_DECISION = JSON.stringify({
  intent: "create", changeType: "component", risk: "low", route: "frontend",
  component: "none", complexity: 3, ambiguity: 2, confidence: 0.9,
});
const NO_QUESTIONS = `{"questions":[]}`;
const ANSWERS = { sharing: "Just me" };

function counted(provider: Provider): { provider: Provider; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    provider: {
      model: provider.model,
      stream: (messages, tools, options) => {
        calls += 1;
        return provider.stream(messages, tools, options);
      },
    },
  };
}

function scripted(...texts: string[]) {
  return counted(new FakeProvider(texts.map((text) => ({ kind: "text" as const, text }))));
}

function round(provider: Provider, request: { analysis?: PromptAnalysis; prompt?: string }) {
  return runIntakeRound({
    request: { prompt: request.prompt ?? PROMPT, answers: ANSWERS, ...(request.analysis ? { analysis: request.analysis } : {}) },
    projectId: null,
    providers: { questions: provider, reply: provider },
    onProgress: () => {},
  });
}

async function firstRoundAnalysis(): Promise<PromptAnalysis> {
  const first = scripted(CREATE_DECISION, NO_QUESTIONS);
  const result = await runIntakeRound({
    request: { prompt: PROMPT },
    projectId: null,
    providers: { questions: first.provider, reply: first.provider },
    onProgress: () => {},
  });
  if (!result.analysis) throw new Error("first round returned no analysis");
  return result.analysis;
}

describe("answer rounds", () => {
  it("skip the analysis call when the first analysis is still fresh", async () => {
    const analysis = await firstRoundAnalysis();
    const provider = scripted(NO_QUESTIONS);
    const result = await round(provider.provider, { analysis });
    expect(provider.calls()).toBe(1);
    expect(result.action).toBe("plan");
    expect(result.analysis).toEqual(analysis);
  });

  it("analyse again when the prompt hash no longer matches", async () => {
    const analysis = await firstRoundAnalysis();
    const provider = scripted(CREATE_DECISION, NO_QUESTIONS);
    await round(provider.provider, { analysis, prompt: "build me a todo app please" });
    expect(provider.calls()).toBe(2);
  });

  it("analyse again when the analysis prompt version is old", async () => {
    const analysis = await firstRoundAnalysis();
    const provider = scripted(CREATE_DECISION, NO_QUESTIONS);
    await round(provider.provider, { analysis: { ...analysis, promptVersion: "analyze@0" } });
    expect(provider.calls()).toBe(2);
  });

  it("analyse again when no analysis is sent", async () => {
    const provider = scripted(CREATE_DECISION, NO_QUESTIONS);
    await round(provider.provider, {});
    expect(provider.calls()).toBe(2);
  });
});
