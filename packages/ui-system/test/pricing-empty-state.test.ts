import { describe, expect, it } from "bun:test";
import { EmptyStateContentSchema } from "../patterns/empty";
import { PricingColumnsContentSchema } from "../patterns/pricing";

const price = { amount: "$22", period: "mo" };
const plan = { name: "Go", description: "For light use", monthly: price, yearly: { ...price, period: "yr" }, action: { label: "Purchase", href: "/checkout" }, features: ["More usage"] };

describe("pricing.columns", () => {
  it("accepts two plans and a yearly saving", () => {
    expect(PricingColumnsContentSchema.safeParse({ heading: "Pick a plan", yearlySaving: "2 months free", plans: [plan, { ...plan, name: "Build" }] }).success).toBe(true);
  });

  it("requires two plans and caps each feature list", () => {
    expect(PricingColumnsContentSchema.safeParse({ heading: "Pick a plan", plans: [plan] }).success).toBe(false);
    expect(PricingColumnsContentSchema.safeParse({ heading: "Pick a plan", plans: [{ ...plan, features: Array.from({ length: 11 }, () => "Usage") }, { ...plan, name: "Build" }] }).success).toBe(false);
  });
});

describe("state.empty", () => {
  it("accepts every supported state variant", () => {
    for (const variant of ["inbox", "search", "cart"]) {
      expect(EmptyStateContentSchema.safeParse({ variant, heading: "Nothing here", body: "Try another action." }).success).toBe(true);
    }
  });

  it("rejects an unknown variant and unexpected fields", () => {
    expect(EmptyStateContentSchema.safeParse({ variant: "orders", heading: "Nothing here", body: "Try another action." }).success).toBe(false);
    expect(EmptyStateContentSchema.safeParse({ variant: "cart", heading: "Nothing here", body: "Try another action.", extra: true }).success).toBe(false);
  });
});
