import { describe, expect, it } from "bun:test";
import { planCheck } from "../src/check";

const PAGES = ["src/app/page.tsx", "src/app/settings/page.tsx"];

describe("planCheck", () => {
  it("smoke-checks the home page when a prompt changed no source file", () => {
    const plan = planCheck({ pageFiles: PAGES, scope: { changedPaths: ["README.md"], addedPaths: [] } });
    expect(plan?.routes).toEqual(["/"]);
    expect(plan?.viewports.map((viewport) => viewport.name)).toEqual(["desktop"]);
    expect(plan?.smokeReason).toContain("home page");
  });

  it("checks changed pages without a smoke reason", () => {
    const plan = planCheck({ pageFiles: PAGES, scope: { changedPaths: ["src/app/settings/page.tsx"], addedPaths: [] } });
    expect(plan?.routes).toContain("/settings");
    expect(plan?.smokeReason).toBeUndefined();
  });

  it("returns nothing when the app has no pages", () => {
    expect(planCheck({ pageFiles: [], scope: { changedPaths: ["src/lib/a.ts"], addedPaths: [] } })).toBeUndefined();
  });

  it("rechecks exactly the requested routes and viewports", () => {
    const plan = planCheck({ pageFiles: PAGES, recheck: { routes: ["/settings"], viewports: ["mobile"] } });
    expect(plan?.routes).toEqual(["/settings"]);
    expect(plan?.viewports.map((viewport) => viewport.name)).toEqual(["mobile"]);
  });
});
