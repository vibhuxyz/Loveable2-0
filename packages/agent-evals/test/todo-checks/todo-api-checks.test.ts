import { describe, expect, it } from "bun:test";
import { evaluationOutcome } from "../../src/app-build/checks";
import { checksAgainstFake, notPassed } from "./run-fake";

const BROWSER_TIMEOUT_MS = 120_000;

describe("todo-api checks against a fake app", () => {
  it("pass every mandatory check, including a real restart, on an app that follows the contract", async () => {
    const checks = await checksAgainstFake("todo-api", {});
    expect(notPassed(checks)).toEqual([]);
    expect(evaluationOutcome(checks)).toBe("passed");
    expect(checks.map((check) => check.name)).toEqual(expect.arrayContaining(["sign out ends the session on the server", "a guest's todo survives an app restart"]));
  }, BROWSER_TIMEOUT_MS);

  it("fail guest and user isolation when todos leak between owners", async () => {
    const checks = await checksAgainstFake("todo-api", { isLeaky: true });
    expect(evaluationOutcome(checks)).toBe("failed");
    expect(notPassed(checks).some((line) => line.startsWith("guest isolation"))).toBe(true);
    expect(notPassed(checks).some((line) => line.startsWith("user isolation"))).toBe(true);
  }, BROWSER_TIMEOUT_MS);

  it("fail session invalidation when sign-out leaves the server session alive", async () => {
    const checks = await checksAgainstFake("todo-api", { keepsSessions: true });
    expect(notPassed(checks).filter((line) => line.startsWith("sign out ends"))).toHaveLength(1);
  }, BROWSER_TIMEOUT_MS);

  it("fail persistence when todos only live in memory and vanish on restart", async () => {
    const checks = await checksAgainstFake("todo-api", { losesDataOnRestart: true });
    expect(notPassed(checks)).toEqual(["a guest's todo survives an app restart: the guest's todo was gone after the app restarted"]);
    expect(evaluationOutcome(checks)).toBe("failed");
  }, BROWSER_TIMEOUT_MS);

  it("report unexpected 5xx responses", async () => {
    const checks = await checksAgainstFake("todo-api", { failsSettings: true });
    expect(notPassed(checks).find((line) => line.startsWith("no unexpected HTTP 5xx"))).toContain("GET /api/settings → 500");
  }, BROWSER_TIMEOUT_MS);
});
