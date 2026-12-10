import { describe, expect, it } from "bun:test";
import { canMerge, canPublish, canPublishWithAcknowledgement } from "@repo/contracts";
import type { ReviewOutcome } from "../src/worker/testing-agent";
import { decideVerdict, mergedMessage, notMergedMessage } from "../src/worker/turn-verdict";

function review(overrides: Partial<ReviewOutcome> = {}): ReviewOutcome {
  return { notes: "", browser: "checked", repair: "none", remaining: [], isCancelled: false, ...overrides };
}

const verdictOf = (overrides: Partial<ReviewOutcome>) => decideVerdict({ compilePassed: true, compileReasons: [], review: review(overrides) });

describe("decideVerdict", () => {
  it("fails a turn whose compile checks failed, whatever the review said", () => {
    expect(decideVerdict({ compilePassed: false, compileReasons: ["tsc failed"], review: review() })).toEqual({ kind: "failed", reasons: ["tsc failed"] });
  });

  it("blocks with the classified reason when the failure is not an application bug", () => {
    expect(verdictOf({ repair: "blocked", remaining: ["500"], blockedBy: { reason: "provisioning", detail: "MONGODB_URI is not set" } })).toEqual({
      kind: "blocked",
      reason: "provisioning",
      detail: "MONGODB_URI is not set",
    });
  });

  it("verifies only when the browser check ran and nothing remains", () => {
    expect(verdictOf({})).toEqual({ kind: "verified" });
    expect(verdictOf({ repair: "fixed" })).toEqual({ kind: "verified" });
  });

  it("is unchecked, never verified, when the browser check is turned off", () => {
    const verdict = verdictOf({ browser: "disabled" });
    expect(verdict).toEqual({ kind: "unchecked" });
    expect(canMerge(verdict)).toBe(true);
    expect(canPublish(verdict.kind)).toBe(false);
    expect(canPublishWithAcknowledgement(verdict.kind)).toBe(true);
  });

  it("blocks every case where the app was not opened in a browser", () => {
    expect(verdictOf({ browser: "app-failed" })).toMatchObject({ kind: "blocked", reason: "app-did-not-start" });
    expect(verdictOf({ browser: "browser-unavailable" })).toMatchObject({ kind: "blocked", reason: "browser-check-skipped" });
    expect(verdictOf({ browser: "no-pages" })).toMatchObject({ kind: "blocked", reason: "browser-check-skipped" });
    expect(verdictOf({ browser: "crashed" })).toMatchObject({ kind: "blocked", reason: "browser-check-crashed" });
    expect(verdictOf({ repair: "recheck-unavailable" })).toMatchObject({ kind: "blocked", reason: "recheck-unavailable" });
    expect(decideVerdict({ compilePassed: true, compileReasons: [], review: undefined })).toMatchObject({ kind: "blocked" });
  });

  it("fails when problems remain or the repair broke the build", () => {
    expect(verdictOf({ repair: "still-failing", remaining: ["/ http-error: 500"] })).toEqual({ kind: "failed", reasons: ["/ http-error: 500"] });
    expect(verdictOf({ repair: "repair-failed", remaining: ["x"] })).toMatchObject({ kind: "failed" });
    expect(verdictOf({ repair: "rolled-back", remaining: ["x"] })).toMatchObject({ kind: "failed" });
    expect(verdictOf({ remaining: ["x"] })).toMatchObject({ kind: "failed" });
  });

  it("blocks a cancelled review", () => {
    expect(verdictOf({ isCancelled: true })).toMatchObject({ kind: "blocked", reason: "cancelled" });
  });

  it("merges only verified and unchecked turns", () => {
    expect(canMerge({ kind: "failed", reasons: [] })).toBe(false);
    expect(canMerge({ kind: "blocked", reason: "infrastructure" })).toBe(false);
    expect(canPublishWithAcknowledgement("failed")).toBe(false);
    expect(canPublishWithAcknowledgement("blocked")).toBe(false);
  });
});

describe("verdict messages", () => {
  it("names build and the browser check on a verified merge", () => {
    expect(mergedMessage({ kind: "verified" })).toContain("build");
    expect(mergedMessage({ kind: "unchecked" })).toContain("not opened in a browser");
  });

  it("says why a turn was not merged and caps the list", () => {
    const reasons = Array.from({ length: 8 }, (_, index) => `problem ${index}`);
    const text = notMergedMessage({ kind: "failed", reasons });
    expect(text).toStartWith("⛔ Not merged to main: problems remain: problem 0");
    expect(text).toContain("(+3 more)");
    expect(notMergedMessage({ kind: "blocked", reason: "app-did-not-start" })).toContain("did not start");
  });
});
