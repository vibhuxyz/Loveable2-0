import { describe, expect, it } from "bun:test";
import { deriveActiveStopNotice } from "./deriveStopNotice";
import { stopNoticeDescription, stopNoticeShortLabel, stopNoticeTitle } from "./stopNoticePresentation";

const BALANCE_CREDITS = 4_500_000;

describe("stop notice presentation", () => {
  it("says the provider, not the wallet, ran dry", () => {
    const notice = { reason: "providerOutOfCredit", detail: "x" };
    expect(stopNoticeTitle(notice)).toContain("AI Provider");
    expect(stopNoticeDescription(notice, BALANCE_CREDITS)).toContain("balance is unaffected");
    expect(stopNoticeShortLabel(notice, BALANCE_CREDITS)).not.toContain("Balance (");
  });

  it("shows the real balance instead of a hard-coded free amount", () => {
    const notice = { reason: "outOfCredits", detail: "x" };
    const description = stopNoticeDescription(notice, 0);
    expect(description).not.toContain("$10.00");
    expect(description).toContain("$0.00");
    expect(stopNoticeShortLabel(notice, BALANCE_CREDITS)).toContain("$4.50");
  });

  it("tells a user with a few cents left to add credits instead of to continue", () => {
    const notice = { reason: "outOfCredits", detail: "x" };
    const description = stopNoticeDescription(notice, 30_000);
    expect(description).toContain("$0.03");
    expect(description).toContain("Add credits");
    expect(stopNoticeDescription(notice, 4_500_000)).toContain("Continue Building");
  });

  it("turns a spending-limit stop into an out-of-balance notice for a nearly empty wallet", () => {
    const live = { reason: "budgetExceeded", detail: "x" };
    expect(deriveActiveStopNotice(live, [], 30_000)?.reason).toBe("outOfCredits");
  });

  it("calls a run limit a spending limit, not a token budget", () => {
    const description = stopNoticeDescription({ reason: "budgetExceeded", detail: "x" }, BALANCE_CREDITS);
    expect(description).toContain("spending limit");
    expect(description).not.toContain("token");
  });

  it("explains a balance that is reserved by another run", () => {
    const notice = { reason: "balanceReserved", detail: "x" };
    expect(stopNoticeTitle(notice)).toContain("Reserved");
  });
});

describe("deriveActiveStopNotice", () => {
  it("does not turn the word 'credit' in a message into an out-of-balance notice", () => {
    const message = {
      id: "m1",
      role: "assistant",
      type: "text",
      content: "Your prepayment credits are depleted at the provider",
      data: {},
    };
    expect(deriveActiveStopNotice(null, [message as never], BALANCE_CREDITS)).toBeNull();
  });

  it("keeps a provider notice from the persisted stop reason", () => {
    const message = {
      id: "m2",
      role: "assistant",
      type: "text",
      content: "paused",
      data: { stopReason: "providerOutOfCredit" },
    };
    expect(deriveActiveStopNotice(null, [message as never], BALANCE_CREDITS)?.reason).toBe("providerOutOfCredit");
  });

  it("only treats a spending-limit stop as out of balance when the wallet is really empty", () => {
    const live = { reason: "budgetExceeded", detail: "x" };
    expect(deriveActiveStopNotice(live, [], 0)?.reason).toBe("outOfCredits");
    expect(deriveActiveStopNotice(live, [], BALANCE_CREDITS)?.reason).toBe("budgetExceeded");
  });
});
