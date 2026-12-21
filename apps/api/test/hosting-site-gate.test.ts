import { describe, expect, it } from "bun:test";
import { PLAN_HOSTING_LIMITS } from "@repo/contracts";
import { decideSiteGate } from "../src/hosting";

describe("hosted site gate", () => {
  it("never limits projects that deploy to the user's own Vercel account", () => {
    expect(decideSiteGate({ hostingMode: "BYO", hasSite: false, siteCount: 999, plan: "FREE" })).toEqual({ ok: true });
  });

  it("lets an already hosted site redeploy even when the plan is full", () => {
    const full = PLAN_HOSTING_LIMITS.FREE.platformSites;
    expect(decideSiteGate({ hostingMode: "PLATFORM", hasSite: true, siteCount: full, plan: "FREE" })).toEqual({ ok: true });
  });

  it("allows a new site while the plan has room", () => {
    const room = PLAN_HOSTING_LIMITS.PRO.platformSites - 1;
    expect(decideSiteGate({ hostingMode: "PLATFORM", hasSite: false, siteCount: room, plan: "PRO" })).toEqual({ ok: true });
  });

  it("refuses a new site once the plan's sites are used, naming the plan and limit", () => {
    const full = PLAN_HOSTING_LIMITS.FREE.platformSites;
    const decision = decideSiteGate({ hostingMode: "PLATFORM", hasSite: false, siteCount: full, plan: "FREE" });
    expect(decision.ok).toBe(false);
    if (decision.ok) return;
    expect(decision.code).toBe("SITE_LIMIT_REACHED");
    expect(decision.details).toEqual({ plan: "FREE", platformSites: full });
    expect(decision.message).toContain("Free");
  });
});
