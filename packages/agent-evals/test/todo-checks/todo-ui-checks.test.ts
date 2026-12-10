import { describe, expect, it } from "bun:test";
import { evaluationOutcome } from "../../src/app-build/checks";
import { checksAgainstFake, notPassed } from "./run-fake";

const UI_TIMEOUT_MS = 240_000;

describe("todo-ui checks against a fake app", () => {
  it("drive the guest, account, settings, logout and restart flows through the page", async () => {
    const checks = await checksAgainstFake("todo-ui", {});
    expect(notPassed(checks)).toEqual([]);
    expect(evaluationOutcome(checks)).toBe("passed");
  }, UI_TIMEOUT_MS);

  it("fail when guests share todos, logout keeps the session, and data dies with the process", async () => {
    const checks = await checksAgainstFake("todo-ui", { isLeaky: true, keepsSessions: true, losesDataOnRestart: true });
    expect(evaluationOutcome(checks)).toBe("failed");
    expect(notPassed(checks).map((line) => line.split(":")[0])).toEqual(
      expect.arrayContaining(["another guest does not see the todo", "logging out ends the session on the server", "a guest's todo survives an app restart"]),
    );
  }, UI_TIMEOUT_MS);
});
