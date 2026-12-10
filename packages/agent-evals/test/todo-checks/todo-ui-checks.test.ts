import { afterEach, describe, expect, it } from "bun:test";
import { evaluationOutcome, runFeatureChecks, type CheckResult } from "../../src/app-build/checks";
import { startFakeTodoApp, type FakeFlaws } from "./fake-todo-app";

const UI_TIMEOUT_MS = 240_000;
const stops: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()));
});

async function checksFor(flaws: FakeFlaws): Promise<CheckResult[]> {
  const app = startFakeTodoApp(flaws);
  stops.push(app.stop);
  return runFeatureChecks({ baseUrl: app.baseUrl, workspaceDir: "", projectEnv: {}, runLabel: "fake-ui", isImageUploadExpected: false, suite: "todo-ui" });
}

const notPassed = (checks: readonly CheckResult[]) => checks.filter((check) => check.status !== "passed").map((check) => `${check.name}: ${check.detail}`);

describe("todo-ui checks against a fake app", () => {
  it("drive the guest, account, settings and logout flows through the page", async () => {
    const checks = await checksFor({});
    expect(notPassed(checks)).toEqual([]);
    expect(evaluationOutcome(checks)).toBe("passed");
  }, UI_TIMEOUT_MS);

  it("fail when guests see each other's todos and when logout keeps the session", async () => {
    const checks = await checksFor({ isLeaky: true, keepsSessions: true });
    expect(evaluationOutcome(checks)).toBe("failed");
    expect(notPassed(checks).map((line) => line.split(":")[0])).toEqual(
      expect.arrayContaining(["another guest does not see the todo", "logging out ends the session on the server"]),
    );
  }, UI_TIMEOUT_MS);
});
