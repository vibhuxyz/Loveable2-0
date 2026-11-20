import { describe, expect, it } from "bun:test";
import { estimateCostCents, summarizeCosts } from "../src/cost-estimate";

describe("task cost estimate", () => {
  it("uses the average past cost of the task type with a safety margin", () => {
    const stats = summarizeCosts(
      [
        { type: "PAGE", costUsd: 0.02 },
        { type: "PAGE", costUsd: 0.04 },
        { type: "PAGE", costUsd: 0.06 },
      ],
      100,
    );
    expect(estimateCostCents(stats, "PAGE")).toBe(6);
  });

  it("estimates zero for a type that has always been free", () => {
    const stats = summarizeCosts(
      [
        { type: "SCHEMA", costUsd: 0 },
        { type: "SCHEMA", costUsd: 0 },
        { type: "SCHEMA", costUsd: 0 },
      ],
      100,
    );
    expect(estimateCostCents(stats, "SCHEMA")).toBe(0);
  });

  it("falls back when a type has too little history", () => {
    const stats = summarizeCosts([{ type: "MEDIA", costUsd: 0.5 }], 100);
    expect(estimateCostCents(stats, "MEDIA")).toBe(5);
    expect(estimateCostCents(stats, "UNKNOWN")).toBe(5);
    expect(estimateCostCents(stats, undefined)).toBe(5);
  });
});
