import { describe, expect, it } from "bun:test";
import { FakeProvider, type Provider } from "@repo/agent-core";
import { PromptQuestionsResponse } from "@repo/contracts";
import { runIntakeRound } from "../src/intake";

const CREATIVE_NEEDS = ["design-choice", "image-choice"];

function analysisJson(fields: Record<string, unknown>): string {
  return JSON.stringify({
    intent: "create", changeType: "component", risk: "low", route: "frontend",
    component: "none", complexity: 2, ambiguity: 2, confidence: 0.9, features: [],
    ...fields,
  });
}

function counted(text: string): { provider: Provider; calls: () => number } {
  const inner = new FakeProvider([{ kind: "text", text }]);
  let calls = 0;
  return {
    calls: () => calls,
    provider: { model: inner.model, stream: (messages, tools, options) => { calls += 1; return inner.stream(messages, tools, options); } },
  };
}

async function roundFor(prompt: string, text: string) {
  const fake = counted(text);
  const round = await runIntakeRound({
    request: { prompt },
    projectId: null,
    providers: { questions: fake.provider, reply: fake.provider },
    onProgress: () => {},
  });
  const asked = round.questions.map((question) => question.need).filter((need) => !CREATIVE_NEEDS.includes(need));
  return { round, asked, calls: fake.calls() };
}

describe("runIntakeRound question selection", () => {
  it("asks nothing for a basic todo, assumes the defaults, and uses one model call", async () => {
    const { round, asked, calls } = await roundFor("build me a basic todo app", analysisJson({ complexity: 2 }));
    expect(calls).toBe(1);
    expect(asked).toEqual([]);
    expect(round.assumptions?.map((item) => item.need)).toEqual(["sharing", "due-dates", "collaboration"]);
    expect(PromptQuestionsResponse.safeParse({ questions: round.questions, assumptions: round.assumptions, action: round.action }).success).toBe(true);
  });

  it("asks only the high-impact decisions the model returns for a complex product", async () => {
    const decisions = [
      { need: "pipeline", label: "Pipeline", text: "How do deals move?", options: ["Fixed stages", "Custom stages"], defaultOptionIndex: 0, impact: "high" },
      { need: "reports", label: "Reports", text: "Do you need reports?", options: ["No", "Weekly digest"], defaultOptionIndex: 0, impact: "low" },
    ];
    const { round, asked } = await roundFor("build a CRM for my sales team", analysisJson({ complexity: 7, decisions }));
    expect(asked).toEqual(["pipeline"]);
    expect(round.assumptions?.map((item) => item.need)).toEqual(["reports"]);
  });

  it("falls back to the catalog when the decisions are invalid", async () => {
    const { asked, calls } = await roundFor("build a todo app with sharing", analysisJson({ complexity: 7, decisions: "broken" }));
    expect(calls).toBe(1);
    expect(asked).toEqual(["sharing", "due-dates"]);
  });
});
