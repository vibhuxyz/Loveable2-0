export interface CheckResult {
  readonly name: string;
  readonly status: "passed" | "failed" | "skipped";
  readonly detail: string;
}

export function passed(name: string, detail = "ok"): CheckResult {
  return { name, status: "passed", detail };
}

export function failed(name: string, detail: string): CheckResult {
  return { name, status: "failed", detail };
}

export function skipped(name: string, detail: string): CheckResult {
  return { name, status: "skipped", detail };
}

export function expectStatus(name: string, actual: number, expected: readonly number[], body: string): CheckResult {
  return expected.includes(actual) ? passed(name, `status ${actual}`) : failed(name, `expected ${expected.join(" or ")}, got ${actual}: ${body.slice(0, 200)}`);
}
