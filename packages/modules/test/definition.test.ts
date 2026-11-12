import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { findModuleSettingsSchema, renderExtendStub } from "../src";
import type { ModuleDefinition } from "../src";

const settingsSchema = z.strictObject({ sessionDays: z.number() });
const authDefinition: ModuleDefinition = {
  manifest: {
    id: "auth",
    version: "1.0.0",
    title: "Authentication",
    requires: [],
    provides: { models: [], routes: [], components: [], envVars: [], tests: [] },
    hooks: ["onUserSignedUp"],
  },
  settingsSchema,
  hooksTypeName: "AuthHooks",
  dependencies: {},
};

describe("findModuleSettingsSchema", () => {
  it("returns the schema of the named module and undefined for others", () => {
    expect(findModuleSettingsSchema([authDefinition], "auth")).toBe(settingsSchema);
    expect(findModuleSettingsSchema([authDefinition], "rbac")).toBeUndefined();
    expect(findModuleSettingsSchema([], "auth")).toBeUndefined();
  });
});

describe("renderExtendStub", () => {
  it("renders an empty hooks object that the compiler checks against the hooks type", () => {
    expect(renderExtendStub("AuthHooks")).toBe(
      'import type { AuthHooks } from "./core/hooks";\n\nexport const hooks: Partial<AuthHooks> = {};\n',
    );
  });

  it("rejects a type name that is not a hooks type", () => {
    expect(() => renderExtendStub("auth")).toThrow(/must look like/);
  });
});
