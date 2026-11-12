import { describe, expect, it } from "bun:test";
import { classifyAppPath, decideAgentWrite } from "../src";
import type { AgentWriteChannel, EjectedLayers } from "../src";

const NOTHING_EJECTED: EjectedLayers = { moduleIds: [], sectionIds: [] };

function decide(path: string, channel: AgentWriteChannel, ejected: EjectedLayers = NOTHING_EJECTED) {
  return decideAgentWrite({ path, channel, ejected });
}

describe("classifyAppPath", () => {
  it("recognises each layer", () => {
    expect(classifyAppPath("src/modules/auth/core/session.ts")).toEqual({ layer: "module-core", moduleId: "auth" });
    expect(classifyAppPath("src/modules/auth/config.ts")).toEqual({ layer: "module-config", moduleId: "auth" });
    expect(classifyAppPath("src/modules/auth/extend.ts")).toEqual({ layer: "module-extend", moduleId: "auth" });
    expect(classifyAppPath("src/components/patterns/hero/cinematic-hero.tsx")).toEqual({ layer: "section", sectionId: "hero" });
    expect(classifyAppPath("src/app.config.ts")).toEqual({ layer: "app-config" });
    expect(classifyAppPath("src/theme.config.ts")).toEqual({ layer: "theme-config" });
    expect(classifyAppPath("src/page-configs/home.page.ts")).toEqual({ layer: "page-config", pageName: "home" });
    expect(classifyAppPath("src/app/page.tsx")).toEqual({ layer: "other" });
  });

  it("is not fooled by letter case", () => {
    expect(classifyAppPath("SRC/Modules/Auth/CORE/x.ts")).toEqual({ layer: "module-core", moduleId: "auth" });
  });

  it("flags traversal, absolute and backslash paths as invalid", () => {
    for (const path of ["src/modules/auth/core/../config.ts", "/src/app.config.ts", "src\\sections\\x", "", "src//a"]) {
      expect(classifyAppPath(path).layer).toBe("invalid");
    }
  });
});

describe("decideAgentWrite", () => {
  it("denies core and sections on every channel", () => {
    expect(decide("src/modules/payments/core/webhook.ts", "file-tool").allowed).toBe(false);
    expect(decide("src/modules/payments/core/webhook.ts", "update-config").allowed).toBe(false);
    expect(decide("src/components/patterns/commerce/product-grid.tsx", "file-tool").allowed).toBe(false);
  });

  it("sends settings files through update_config only", () => {
    expect(decide("src/modules/rbac/config.ts", "update-config").allowed).toBe(true);
    const direct = decide("src/modules/rbac/config.ts", "file-tool");
    expect(direct).toEqual({
      allowed: false,
      reason: 'Cannot write "src/modules/rbac/config.ts": settings files change only through update_config',
    });
  });

  it("lets normal code, including extend.ts, use the file tool", () => {
    expect(decide("src/modules/payments/extend.ts", "file-tool").allowed).toBe(true);
    expect(decide("src/app/checkout/page.tsx", "file-tool").allowed).toBe(true);
    expect(decide("src/app/checkout/page.tsx", "update-config").allowed).toBe(false);
  });

  it("unlocks only the ejected module or section", () => {
    const ejected: EjectedLayers = { moduleIds: ["images"], sectionIds: ["hero"] };
    expect(decide("src/modules/images/core/app-image.tsx", "file-tool", ejected).allowed).toBe(true);
    expect(decide("src/components/patterns/hero/cinematic-hero.tsx", "file-tool", ejected).allowed).toBe(true);
    expect(decide("src/modules/auth/core/session.ts", "file-tool", ejected).allowed).toBe(false);
    expect(decide("src/components/patterns/commerce/product-grid.tsx", "file-tool", ejected).allowed).toBe(false);
  });

  it("denies invalid paths", () => {
    expect(decide("src/modules/auth/core/../config.ts", "file-tool").allowed).toBe(false);
  });
});
