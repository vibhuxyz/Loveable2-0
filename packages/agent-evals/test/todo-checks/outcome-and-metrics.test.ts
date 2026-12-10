import { describe, expect, it } from "bun:test";
import { evaluationOutcome } from "../../src/app-build/checks";
import { advisory, failed, passed, skipped } from "../../src/app-build/checks/types";
import { countMessages } from "../../src/app-build/metrics";

describe("evaluationOutcome", () => {
  it("never passes with a skipped mandatory check, and ignores advisory results", () => {
    expect(evaluationOutcome([passed("a"), passed("b")])).toBe("passed");
    expect(evaluationOutcome([passed("a"), skipped("b", "no control found")])).toBe("inconclusive");
    expect(evaluationOutcome([passed("a"), advisory(skipped("b", "optional"))])).toBe("passed");
    expect(evaluationOutcome([skipped("a", "x"), failed("b", "broken")])).toBe("failed");
    expect(evaluationOutcome([passed("a"), advisory(failed("b", "cosmetic"))])).toBe("passed");
    expect(evaluationOutcome([])).toBe("inconclusive");
  });
});

describe("countMessages", () => {
  it("counts repair attempts, rollbacks and diagnostic tool calls from stored messages", () => {
    const counts = countMessages([
      { type: "text", content: "Verification failed, retrying", data: { verificationRetry: true } },
      { type: "text", content: "repair prompt", data: { verificationRetry: true, browserRepair: true, repairAttempt: 1 } },
      { type: "text", content: "↩️ rolled back", data: { repairRollback: 1 } },
      { type: "toolCall", content: "check_database", data: { toolName: "check_database" } },
      { type: "toolCall", content: "app_server_logs", data: null },
      { type: "toolCall", content: "check_database", data: null },
      { type: "toolCall", content: "write_file", data: null },
      { type: "text", content: "plain", data: null },
    ]);
    expect(counts).toEqual({
      repairAttempts: 2,
      browserRepairAttempts: 1,
      rollbacks: 1,
      toolCalls: 4,
      diagnosticToolCalls: { app_server_logs: 1, check_database: 2 },
    });
  });
});
