import { describe, expect, test } from "bun:test";
import { resolveStopNotice } from "../src";

describe("resolveStopNotice", () => {
  test("says the provider is out of credit, not the user", () => {
    const notice = resolveStopNotice("providerOutOfCredit");
    expect(notice.stopReason).toBe("providerOutOfCredit");
    expect(notice.content).toContain("model provider has no credit left");
    expect(notice.content).toContain("Your credit balance is unaffected");
    expect(notice.content.toLowerCase()).not.toContain("out of credit");
  });

  test("still treats an unknown reason as a model provider error", () => {
    expect(resolveStopNotice("somethingNew").stopReason).toBe("fatalError");
  });
});
