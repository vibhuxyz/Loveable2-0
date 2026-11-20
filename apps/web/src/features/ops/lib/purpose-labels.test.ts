import { describe, expect, it } from "bun:test";
import { CHARGE_PURPOSES } from "@repo/contracts";
import { EARLIER_SPEND_LABEL, purposeLabel } from "./purpose-labels";

describe("purposeLabel", () => {
  it("gives every charge purpose its own readable label", () => {
    const labels = CHARGE_PURPOSES.map((purpose) => purposeLabel(purpose));
    expect(new Set(labels).size).toBe(CHARGE_PURPOSES.length);
    expect(labels.every((label) => label.length > 0 && !label.includes("_"))).toBe(true);
  });

  it("calls spend with no purpose earlier", () => {
    expect(purposeLabel(null)).toBe(EARLIER_SPEND_LABEL);
  });
});
