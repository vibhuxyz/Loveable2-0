import { describe, expect, it } from "bun:test";
import { ModuleManifestSchema } from "../src";

const validManifest = {
  id: "rbac",
  version: "1.0.0",
  title: "Roles and permissions",
  requires: ["auth"],
  provides: {
    models: ["Role"],
    routes: ["/403"],
    components: ["ForbiddenPage"],
    envVars: [],
    tests: ["rbac.access.test.ts"],
  },
  hooks: ["canEditPost"],
};

describe("ModuleManifestSchema", () => {
  it("accepts a complete manifest", () => {
    expect(ModuleManifestSchema.safeParse(validManifest).success).toBe(true);
  });

  it("rejects a module that requires itself", () => {
    const result = ModuleManifestSchema.safeParse({ ...validManifest, requires: ["rbac"] });
    expect(result.success).toBe(false);
  });

  it("rejects unknown module ids, bad versions and unknown keys", () => {
    expect(ModuleManifestSchema.safeParse({ ...validManifest, id: "billing" }).success).toBe(false);
    expect(ModuleManifestSchema.safeParse({ ...validManifest, version: "1.0" }).success).toBe(false);
    expect(ModuleManifestSchema.safeParse({ ...validManifest, extra: true }).success).toBe(false);
  });

  it("rejects hook names outside the on/can convention and duplicate items", () => {
    expect(ModuleManifestSchema.safeParse({ ...validManifest, hooks: ["doThing"] }).success).toBe(false);
    expect(ModuleManifestSchema.safeParse({ ...validManifest, requires: ["auth", "auth"] }).success).toBe(false);
  });

  it("caps list sizes and requires upper-case env var names", () => {
    const tooMany = Array.from({ length: 51 }, (_, index) => `Model${index}`);
    const manyModels = { ...validManifest.provides, models: tooMany };
    expect(ModuleManifestSchema.safeParse({ ...validManifest, provides: manyModels }).success).toBe(false);
    const badEnv = { ...validManifest.provides, envVars: ["razorpay_key"] };
    expect(ModuleManifestSchema.safeParse({ ...validManifest, provides: badEnv }).success).toBe(false);
  });
});
