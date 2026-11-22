import { FakeProvider } from "@repo/agent-core";
import { INTAKE_EVAL_CASES, type IntakeEvalCase } from "./cases";
import { measureRound } from "./measure-round";
import { caseFailures, formatCaseRow } from "./score";

const DEFAULT_FAKE_COMPLEXITY = 6;

function fakeAnalysis(evalCase: IntakeEvalCase): string {
  const fake = evalCase.fake ?? { complexity: DEFAULT_FAKE_COMPLEXITY };
  return JSON.stringify({
    intent: "create",
    changeType: "component",
    risk: "low",
    route: "frontend",
    component: "none",
    complexity: fake.complexity,
    ambiguity: 3,
    confidence: 0.9,
    features: [],
    decisions: fake.decisions ?? [],
    known: fake.known ?? [],
  });
}

const rows = await Promise.all(
  INTAKE_EVAL_CASES.map(async (evalCase) => {
    const provider = new FakeProvider([{ kind: "text", text: fakeAnalysis(evalCase) }]);
    const round = await measureRound(evalCase.prompt, provider);
    return {
      name: evalCase.name,
      latencyMs: round.latencyMs,
      modelCalls: round.modelCalls,
      complexity: round.complexity,
      needs: round.questions.map((question) => question.need),
      isCatalogFallback: false,
      failures: caseFailures({ ...evalCase, mustMention: [] }, round.questions),
    };
  }),
);

for (const row of rows) process.stdout.write(`${formatCaseRow(row)}\n`);
if (rows.some((row) => row.failures.length > 0)) process.exitCode = 1;
