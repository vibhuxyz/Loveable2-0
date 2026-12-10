import { describe, expect, it } from "bun:test";
import { mergeMessage } from "../src/worker/agent-job/merge-message";

const MERGED = { merged: true, conflict: false, message: "" };

describe("mergeMessage", () => {
  it("says the browser check passed only when it ran", () => {
    expect(mergeMessage(MERGED, { passed: true, notes: "", browserChecked: true })).toBe("✅ Typecheck, lint and the browser check passed. Merged to main.");
    expect(mergeMessage(MERGED, { passed: true, notes: "", browserChecked: false })).toContain("not checked in a browser");
    expect(mergeMessage(MERGED, undefined)).toContain("not checked in a browser");
  });

  it("does not call a merge verified when the testing agent still found problems", () => {
    const text = mergeMessage(MERGED, { passed: false, notes: "", browserChecked: true });
    expect(text.startsWith("⚠️")).toBe(true);
    expect(text).toContain("still found problems");
  });

  it("keeps the conflict and failure messages", () => {
    expect(mergeMessage({ merged: false, conflict: true, message: "src/a.ts" }, undefined)).toContain("hit a conflict: src/a.ts");
    expect(mergeMessage({ merged: false, conflict: false, message: "locked" }, undefined)).toContain("merging to main failed: locked");
  });
});
