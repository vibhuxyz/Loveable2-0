import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { formatConfigFile, mergeConfigPatch, parseConfigFile, validateConfigPatch } from "../src";
import type { JsonObject } from "../src";

const heroSchema = z.strictObject({
  align: z.enum(["left", "center"]),
  animation: z.strictObject({
    speed: z.enum(["slow", "normal", "fast"]),
    stagger: z.enum(["none", "soft"]),
  }),
  links: z.array(z.string()),
});

const current: JsonObject = {
  align: "left",
  animation: { speed: "normal", stagger: "soft" },
  links: ["a", "b"],
};

const FILE = "src/page-configs/home.page.ts";

describe("mergeConfigPatch", () => {
  it("merges objects deeply and replaces arrays and scalars", () => {
    const merged = mergeConfigPatch(current, { animation: { speed: "slow" }, links: ["c"] });
    expect(merged).toEqual({ align: "left", animation: { speed: "slow", stagger: "soft" }, links: ["c"] });
  });

  it("does not mutate the current value", () => {
    mergeConfigPatch(current, { align: "center" });
    expect(current.align).toBe("left");
  });
});

describe("validateConfigPatch", () => {
  it("returns the merged config when the patch is valid", () => {
    const result = validateConfigPatch({ file: FILE, patch: { align: "center" }, current, schema: heroSchema });
    expect(result).toEqual({ ok: true, file: FILE, merged: { ...current, align: "center" } });
  });

  it("reports the exact path and message of an invalid value", () => {
    const result = validateConfigPatch({ file: FILE, patch: { animation: { speed: "warp" } }, current, schema: heroSchema });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("INVALID_CONFIG");
    expect(result.issues[0]?.path).toBe("animation.speed");
    expect(result.omittedIssueCount).toBe(0);
  });

  it("rejects files that are not settings files", () => {
    const result = validateConfigPatch({ file: "src/modules/auth/core/session.ts", patch: {}, current, schema: heroSchema });
    expect(result.ok === false && result.code).toBe("INVALID_FILE");
  });

  it("rejects oversized patches, deep patches and prototype keys", () => {
    const huge = { links: ["x".repeat(20 * 1024)] };
    const deep = { a: { b: { c: { d: { e: { f: { g: { h: { i: { j: 1 } } } } } } } } } };
    const proto = JSON.parse('{"__proto__": {"polluted": true}}') as JsonObject;
    const codes = [huge, deep, proto].map((patch) => {
      const result = validateConfigPatch({ file: FILE, patch, current, schema: heroSchema });
      return result.ok ? "ok" : result.code;
    });
    expect(codes).toEqual(["PATCH_TOO_LARGE", "PATCH_NOT_ALLOWED", "PATCH_NOT_ALLOWED"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("caps the reported issues and counts the rest", () => {
    const schema = z.strictObject(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, z.string()])));
    const patch = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, i]));
    const result = validateConfigPatch({ file: FILE, patch, current: {}, schema });
    expect(result.ok === false && result.issues.length).toBe(20);
    expect(result.ok === false && result.omittedIssueCount).toBe(10);
  });
});

describe("config file format", () => {
  const parts = { typeName: "PageConfig", importPath: "@/components/patterns/page-config", value: current };

  it("round-trips through format and parse", () => {
    const parsed = parseConfigFile(formatConfigFile(parts));
    expect(parsed).toEqual({ ok: true, parts });
  });

  it("rejects hand-written files that are not canonical", () => {
    const handWritten = 'import type { PageConfig } from "x";\n\nexport default { align: "left", } satisfies PageConfig;\n';
    const parsed = parseConfigFile(handWritten);
    expect(parsed.ok === false && parsed.reason).toContain("not valid JSON");
    expect(parseConfigFile("export default {};").ok).toBe(false);
  });

  it("rejects a satisfies clause naming a different type", () => {
    const mismatched = formatConfigFile(parts).replace("satisfies PageConfig", "satisfies Other");
    expect(parseConfigFile(mismatched).ok).toBe(false);
  });
});
