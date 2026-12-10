import { afterEach, describe, expect, it } from "bun:test";
import { evaluationOutcome, runFeatureChecks, type CheckResult } from "../../src/app-build/checks";
import { startFakeTodoApp, type FakeFlaws } from "./fake-todo-app";

const BROWSER_TIMEOUT_MS = 120_000;
const stops: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()));
});

async function checksFor(flaws: FakeFlaws): Promise<CheckResult[]> {
  const app = startFakeTodoApp(flaws);
  stops.push(app.stop);
  return runFeatureChecks({ baseUrl: app.baseUrl, workspaceDir: "", projectEnv: {}, runLabel: "fake", isImageUploadExpected: false, suite: "todo-api" });
}

const failedNames = (checks: readonly CheckResult[]) => checks.filter((check) => check.status !== "passed").map((check) => `${check.name}: ${check.detail}`);

describe("todo-api checks against a fake app", () => {
  it("pass every mandatory check on an app that follows the contract", async () => {
    const checks = await checksFor({});
    expect(failedNames(checks)).toEqual([]);
    expect(evaluationOutcome(checks)).toBe("passed");
    expect(checks.map((check) => check.name)).toContain("sign out ends the session on the server");
  }, BROWSER_TIMEOUT_MS);

  it("fail guest and user isolation when todos leak between owners", async () => {
    const checks = await checksFor({ isLeaky: true });
    expect(evaluationOutcome(checks)).toBe("failed");
    expect(failedNames(checks).some((line) => line.startsWith("guest isolation"))).toBe(true);
    expect(failedNames(checks).some((line) => line.startsWith("user isolation"))).toBe(true);
  }, BROWSER_TIMEOUT_MS);

  it("fail session invalidation when sign-out leaves the server session alive", async () => {
    const checks = await checksFor({ keepsSessions: true });
    expect(failedNames(checks).filter((line) => line.startsWith("sign out ends"))).toHaveLength(1);
  }, BROWSER_TIMEOUT_MS);

  it("report unexpected 5xx responses", async () => {
    const checks = await checksFor({ failsSettings: true });
    expect(failedNames(checks).find((line) => line.startsWith("no unexpected HTTP 5xx"))).toContain("GET /api/settings → 500");
  }, BROWSER_TIMEOUT_MS);
});
