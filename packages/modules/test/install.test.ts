import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { checksumFiles, fillMissingSettings, mergePackageDependencies, resolveInstallOrder } from "../src";
import type { ModuleDefinition } from "../src";

function definition(id: ModuleDefinition["manifest"]["id"], requires: ModuleDefinition["manifest"]["requires"]): ModuleDefinition {
  return {
    manifest: { id, version: "1.0.0", title: id, requires, provides: { models: [], routes: [], components: [], envVars: [], tests: [] }, hooks: [] },
    settingsSchema: z.object({}),
    hooksTypeName: "XHooks",
    dependencies: {},
  };
}

const definitions = [definition("auth", []), definition("rbac", ["auth"]), definition("crud", ["rbac"])];

describe("resolveInstallOrder", () => {
  it("puts required modules first and skips installed ones", () => {
    expect(resolveInstallOrder({ definitions, requestedId: "crud", installedIds: [] })).toEqual({ ok: true, order: ["auth", "rbac", "crud"] });
    expect(resolveInstallOrder({ definitions, requestedId: "crud", installedIds: ["auth"] })).toEqual({ ok: true, order: ["rbac", "crud"] });
    expect(resolveInstallOrder({ definitions, requestedId: "auth", installedIds: ["auth"] })).toEqual({ ok: true, order: [] });
  });

  it("reports unknown modules and cycles", () => {
    expect(resolveInstallOrder({ definitions, requestedId: "payments", installedIds: [] })).toEqual({ ok: false, reason: 'Unknown module "payments"' });
    const cyclic = [definition("auth", ["rbac"]), definition("rbac", ["auth"])];
    const result = resolveInstallOrder({ definitions: cyclic, requestedId: "auth", installedIds: [] });
    expect(result.ok === false && result.reason).toContain("cycle");
  });
});

describe("mergePackageDependencies", () => {
  const source = JSON.stringify({ name: "app", dependencies: { zod: "^4.0.0" } });

  it("adds only missing dependencies, sorted, and never changes an existing version", () => {
    const result = mergePackageDependencies(source, { zod: "^3.0.0", bcryptjs: "^3.0.3" });
    expect(result.ok && result.added).toEqual(["bcryptjs"]);
    expect(result.ok && JSON.parse(result.source).dependencies).toEqual({ bcryptjs: "^3.0.3", zod: "^4.0.0" });
  });

  it("returns the source untouched when nothing is missing", () => {
    expect(mergePackageDependencies(source, { zod: "^4.0.0" })).toEqual({ ok: true, source, added: [] });
  });

  it("rejects package.json that is not valid", () => {
    expect(mergePackageDependencies("{", {}).ok).toBe(false);
    expect(mergePackageDependencies("[]", {}).ok).toBe(false);
  });
});

describe("checksumFiles", () => {
  it("ignores file order and changes with any path or content change", () => {
    const first = checksumFiles([{ path: "a", content: "1" }, { path: "b", content: "2" }]);
    expect(checksumFiles([{ path: "b", content: "2" }, { path: "a", content: "1" }])).toBe(first);
    expect(checksumFiles([{ path: "a", content: "1" }, { path: "b", content: "3" }])).not.toBe(first);
    expect(checksumFiles([{ path: "a", content: "1" }, { path: "c", content: "2" }])).not.toBe(first);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("fillMissingSettings", () => {
  it("adds only keys the current settings lack, at any depth, and never changes existing values", () => {
    const current = { a: 1, nested: { keep: "mine" }, list: [1] };
    const defaults = { a: 9, b: 2, nested: { keep: "default", extra: true }, list: [7, 8], deep: { x: { y: 1 } } };
    const result = fillMissingSettings(current, defaults);
    expect(result.value).toEqual({ a: 1, nested: { keep: "mine", extra: true }, list: [1], b: 2, deep: { x: { y: 1 } } });
    expect([...result.added].sort()).toEqual(["b", "deep", "nested.extra"]);
  });

  it("returns the current value untouched when nothing is missing", () => {
    const result = fillMissingSettings({ a: 1 }, { a: 2 });
    expect(result).toEqual({ value: { a: 1 }, added: [] });
  });
});
