import { describe, expect, it } from "bun:test";
import { MAX_DROPPED_PAGES_LISTED, formatDroppedPages } from "../src/worker/plan-message";

describe("formatDroppedPages", () => {
  it("says nothing when no page task was dropped", () => {
    expect(formatDroppedPages([])).toBe("");
  });

  it("lists each dropped page with its reason", () => {
    const text = formatDroppedPages([{ title: "Page /sign-up: Create an account", reason: "an installed module already provides this route" }]);
    expect(text).toBe("Page tasks skipped:\n- Page /sign-up: Create an account (an installed module already provides this route)");
  });

  it("caps the list and counts the rest", () => {
    const many = Array.from({ length: MAX_DROPPED_PAGES_LISTED + 3 }, (_, index) => ({ title: `Page /p${index}`, reason: "r" }));
    const lines = formatDroppedPages(many).split("\n");
    expect(lines).toHaveLength(MAX_DROPPED_PAGES_LISTED + 2);
    expect(lines.at(-1)).toBe("(+3 more)");
  });
});
