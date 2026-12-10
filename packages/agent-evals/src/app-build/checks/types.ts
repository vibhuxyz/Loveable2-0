export interface CheckResult {
  readonly name: string;
  readonly status: "passed" | "failed" | "skipped";
  readonly detail: string;
  readonly mandatory: boolean;
}

export type EvaluationOutcome = "passed" | "failed" | "inconclusive";

export function passed(name: string, detail = "ok"): CheckResult {
  return { name, status: "passed", detail, mandatory: true };
}

export function failed(name: string, detail: string): CheckResult {
  return { name, status: "failed", detail, mandatory: true };
}

export function skipped(name: string, detail: string): CheckResult {
  return { name, status: "skipped", detail, mandatory: true };
}

export function advisory(result: CheckResult): CheckResult {
  return { ...result, mandatory: false };
}

export function expectStatus(name: string, actual: number, expected: readonly number[], body: string): CheckResult {
  return expected.includes(actual) ? passed(name, `status ${actual}`) : failed(name, `expected ${expected.join(" or ")}, got ${actual}: ${body.slice(0, 200)}`);
}

export function evaluationOutcome(checks: readonly CheckResult[]): EvaluationOutcome {
  if (checks.some((check) => check.status === "failed" && check.mandatory)) return "failed";
  if (checks.length === 0 || checks.some((check) => check.status === "skipped" && check.mandatory)) return "inconclusive";
  return "passed";
}
