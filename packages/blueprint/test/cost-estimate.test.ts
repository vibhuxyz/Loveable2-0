import { describe, expect, it } from "bun:test";
import { estimateCostCredits, summarizeCosts } from "../src/cost-estimate";

const FALLBACK_CREDITS = 50_000;

describe("task cost estimate", () => {
  it("uses the average past cost of the task type with a safety margin", () => {
    const stats = summarizeCosts([
      { type: "PAGE", costCredits: 20_000 },
      { type: "PAGE", costCredits: 40_000 },
      { type: "PAGE", costCredits: 60_000 },
    ]);
    expect(estimateCostCredits(stats, "PAGE")).toBe(60_000);
  });

  it("estimates zero for a type that has always been free", () => {
    const stats = summarizeCosts([
      { type: "SCHEMA", costCredits: 0 },
      { type: "SCHEMA", costCredits: 0 },
      { type: "SCHEMA", costCredits: 0 },
    ]);
    expect(estimateCostCredits(stats, "SCHEMA")).toBe(0);
  });

  it("falls back when a type has too little history", () => {
    const stats = summarizeCosts([{ type: "MEDIA", costCredits: 500_000 }]);
    expect(estimateCostCredits(stats, "MEDIA")).toBe(FALLBACK_CREDITS);
    expect(estimateCostCredits(stats, "UNKNOWN")).toBe(FALLBACK_CREDITS);
    expect(estimateCostCredits(stats, undefined)).toBe(FALLBACK_CREDITS);
  });
});
