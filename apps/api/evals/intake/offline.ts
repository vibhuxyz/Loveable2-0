import { FakeProvider } from "@repo/agent-core";
import { INTAKE_EVAL_CASES } from "./cases";
import { measureRound } from "./measure-round";
import { caseFailures, formatCaseRow } from "./score";

const FAKE_ANALYSIS = JSON.stringify({
  intent: "create",
  changeType: "component",
  risk: "low",
  route: "frontend",
  component: "none",
  complexity: 3,
  ambiguity: 3,
  confidence: 0.9,
  features: [],
});
const NO_MODEL_QUESTIONS = `{"questions":[]}`;

const rows = await Promise.all(
  INTAKE_EVAL_CASES.map(async (evalCase) => {
    const provider = new FakeProvider([
      { kind: "text", text: FAKE_ANALYSIS },
      { kind: "text", text: NO_MODEL_QUESTIONS },
    ]);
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
