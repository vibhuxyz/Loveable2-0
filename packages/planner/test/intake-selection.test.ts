import { describe, expect, it } from "bun:test";
import type { OpenDecision } from "@repo/contracts";
import { discoveryCandidates, selectIntakeQuestions, type IntakeSelectionInput } from "../src";
import { MUST_ASK_NEEDS, SIMPLE_COMPLEXITY_MAX } from "../src/intake-selection";

const TODO_PROMPT = "build me a basic todo app";
const COMPLEX = SIMPLE_COMPLEXITY_MAX + 3;

function decision(need: string, impact: OpenDecision["impact"]): OpenDecision {
  return { need, label: need, text: `Decide ${need}?`, options: ["First", "Second"], defaultOptionIndex: 1, impact };
}

function input(prompt: string, overrides: Partial<IntakeSelectionInput> = {}): IntakeSelectionInput {
  return {
    prompt,
    complexity: COMPLEX,
    decisions: [],
    known: {},
    answers: {},
    catalog: discoveryCandidates(prompt),
    ...overrides,
  };
}

const needsOf = (questions: readonly { need: string }[]) => questions.map((question) => question.need);

describe("selectIntakeQuestions", () => {
  it("asks nothing for a basic todo and assumes the defaults", () => {
    const result = selectIntakeQuestions(input(TODO_PROMPT, { complexity: 2 }));
    expect(result.questions).toEqual([]);
    expect(result.assumptions.map((item) => item.options[item.defaultOptionIndex])).toEqual([
      "Just me",
      "Due dates on tasks",
      "One person at a time",
    ]);
  });

  it("treats the words simple, basic and minimal as a simple request", () => {
    const result = selectIntakeQuestions(input("a minimal todo app", { complexity: COMPLEX }));
    expect(result.questions).toEqual([]);
  });

  it("asks a bakery's money and order topics even when the request is simple", () => {
    const prompt = "simple bakery site, customers order cakes for pickup";
    const result = selectIntakeQuestions(input(prompt, { complexity: 2 }));
    expect(needsOf(result.questions)).toEqual(expect.arrayContaining(["payment-method", "guest-checkout"]));
    expect(result.questions.every((question) => MUST_ASK_NEEDS.has(question.need) || question.inputType !== "single")).toBe(true);
  });

  it("asks only high-impact decisions for a complex product and caps them", () => {
    const decisions = [
      decision("pipeline-stages", "high"),
      decision("lead-sources", "low"),
      decision("team-roles", "high"),
      decision("integrations", "high"),
      decision("reports", "high"),
      decision("exports", "high"),
    ];
    const result = selectIntakeQuestions(input("build a CRM for my sales team", { decisions }));
    expect(needsOf(result.questions)).toEqual(["pipeline-stages", "team-roles", "integrations", "reports"]);
    expect(needsOf(result.assumptions)).toEqual(["lead-sources", "exports"]);
  });

  it("lets the catalog wording win over a decision with the same need", () => {
    const decisions = [decision("sharing", "high")];
    const result = selectIntakeQuestions(input("build a todo app", { decisions }));
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.text).toBe("Should people share lists with others?");
    expect(result.questions[0]?.defaultOptionIndex).toBe(0);
  });

  it("falls back to the catalog when a complex request has no decisions", () => {
    const result = selectIntakeQuestions(input("build a todo app"));
    expect(needsOf(result.questions)).toEqual(["sharing", "due-dates"]);
  });

  it("does not ask for a business name the request already gives", () => {
    const prompt = "build a site for our bakery";
    const known = { "business-name": "our bakery" };
    const withKnown = selectIntakeQuestions(input(prompt, { known }));
    const without = selectIntakeQuestions(input(prompt));
    expect(needsOf(withKnown.questions)).not.toContain("business-name");
    expect(needsOf(without.questions)).toContain("business-name");
  });

  it("ignores a known fact that is not in the request", () => {
    const prompt = "build a site for our bakery";
    const result = selectIntakeQuestions(input(prompt, { known: { "business-name": "Invented Name" } }));
    expect(needsOf(result.questions)).toContain("business-name");
  });

  it("drops a decision whose need is already known", () => {
    const prompt = "todo app where teams share lists";
    const result = selectIntakeQuestions(
      input(prompt, { decisions: [decision("sharing", "high")], known: { sharing: "share lists" } }),
    );
    expect(needsOf(result.questions)).not.toContain("sharing");
  });

  it("returns only follow-ups the answers unlocked on an answer round", () => {
    const prompt = "build a site for our bakery called Sunrise Loaves";
    const answers = { "ordering-mode": "Pickup orders" };
    const result = selectIntakeQuestions(input(prompt, { answers, catalog: discoveryCandidates(prompt, answers) }));
    expect(needsOf(result.questions)).toContain("pickup-scheduling");
    expect(result.assumptions).toEqual([]);
  });

  it("keeps every must-ask need in the catalog", () => {
    const prompt = "build a site for our bakery";
    const catalogNeeds = new Set(
      [...discoveryCandidates(prompt), ...discoveryCandidates(prompt, { "ordering-mode": "Pickup orders" })].map(
        (question) => question.need,
      ),
    );
    for (const need of MUST_ASK_NEEDS) expect(catalogNeeds.has(need)).toBe(true);
  });
});
