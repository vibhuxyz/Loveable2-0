import { describe, expect, it } from "bun:test";
import { isShadowingRouteRootPath, rootRouteDirOf } from "../src/route-roots";

describe("route roots", () => {
  it("recognises root app/ and pages/ paths in any spelling", () => {
    expect(rootRouteDirOf("app/memory/PRD.md")).toBe("app");
    expect(rootRouteDirOf("./pages/index.tsx")).toBe("pages");
    expect(rootRouteDirOf("/app")).toBe("app");
    expect(rootRouteDirOf("src/app/page.tsx")).toBeUndefined();
    expect(rootRouteDirOf("apps/x.ts")).toBeUndefined();
  });

  it("only shadows when the project routes from src/", () => {
    expect(isShadowingRouteRootPath("app/page.tsx", ["app"])).toBe(true);
    expect(isShadowingRouteRootPath("app/page.tsx", [])).toBe(false);
  });
});
