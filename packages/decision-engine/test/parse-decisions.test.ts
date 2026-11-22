import { describe, expect, it } from "bun:test";
import { OPEN_DECISION_LIMITS } from "@repo/contracts";
import { parseDecisions } from "../src/analyze/decisions";

function decision(overrides: Record<string, unknown> = {}) {
  return {
    need: "sharing",
    label: "Sharing",
    text: "Should people share lists?",
    options: ["Just me", "Share with others"],
    defaultOptionIndex: 0,
    impact: "high",
    ...overrides,
  };
}

describe("parseDecisions", () => {
  it("returns nothing for output that is not an object", () => {
    expect(parseDecisions(undefined).decisions).toEqual([]);
    expect(parseDecisions("text").decisions).toEqual([]);
    expect(parseDecisions({ decisions: "nope" }).decisions).toEqual([]);
  });

  it("slugifies needs and flattens whitespace", () => {
    const [parsed] = parseDecisions({ decisions: [decision({ need: "Team Sharing!", text: "  Share\n  lists? " })] }).decisions;
    expect(parsed?.need).toBe("team-sharing");
    expect(parsed?.text).toBe("Share lists?");
  });

  it("treats an unknown impact as low", () => {
    const [parsed] = parseDecisions({ decisions: [decision({ impact: "critical" })] }).decisions;
    expect(parsed?.impact).toBe("low");
  });

  it("resets an out-of-range default to the first option", () => {
    const [parsed] = parseDecisions({ decisions: [decision({ defaultOptionIndex: 9 })] }).decisions;
    expect(parsed?.defaultOptionIndex).toBe(0);
  });

  it("caps options and reports decisions with too few options", () => {
    const many = parseDecisions({ decisions: [decision({ options: ["a", "b", "c", "d", "e", "f"] })] });
    expect(many.decisions[0]?.options).toEqual(["a", "b", "c", "d"]);
    const few = parseDecisions({ decisions: [decision({ options: ["only"] })] });
    expect(few.decisions).toEqual([]);
    expect(few.skipped).toHaveLength(1);
  });

  it("drops duplicate needs and reports why", () => {
    const parsed = parseDecisions({ decisions: [decision(), decision({ text: "Again?" })] });
    expect(parsed.decisions).toHaveLength(1);
    expect(parsed.skipped).toEqual([{ index: 1, reason: "duplicate need sharing" }]);
  });

  it("caps the number of decisions", () => {
    const items = Array.from({ length: 12 }, (_, index) => decision({ need: `need-${index}` }));
    const parsed = parseDecisions({ decisions: items });
    expect(parsed.decisions).toHaveLength(OPEN_DECISION_LIMITS.maxDecisions);
    expect(parsed.skipped).toHaveLength(4);
  });

  it("reads known facts and ignores malformed ones", () => {
    const parsed = parseDecisions({
      known: [{ need: "Business Name", value: " Sunrise  Loaves " }, { need: "x" }, "junk"],
    });
    expect(parsed.known).toEqual({ "business-name": "Sunrise Loaves" });
  });
});
