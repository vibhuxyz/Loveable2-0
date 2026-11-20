import { describe, expect, it } from "bun:test";
import { LOW_BALANCE_CREDITS, isLowBalance } from "./lowBalance";

describe("isLowBalance", () => {
  it("warns below 20% of one run's reserve", () => {
    expect(LOW_BALANCE_CREDITS).toBe(1_000_000);
    expect(isLowBalance(999_999)).toBe(true);
  });

  it("stays quiet with a comfortable balance and when already empty", () => {
    expect(isLowBalance(1_000_000)).toBe(false);
    expect(isLowBalance(0)).toBe(false);
  });
});
