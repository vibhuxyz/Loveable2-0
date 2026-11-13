import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "bun:test";
import { PATTERNS } from "../src/patterns";
import { PageConfigSchema } from "../patterns/page/page-config";
import { SECTION_CONTENT_SCHEMAS, CONTENT_SECTION_TYPES } from "../patterns/page/sections";
import { SECTION_SHELL_DEFAULTS, SHELL_TONES } from "../patterns/page/section-shell-settings";
import { TONE_APPLY, TONE_CAPTURE } from "../patterns/page/section-tones";
import { SECTION_FIXTURES } from "./section-fixtures";

const HERO_ID = "hero.cinematic";
const patternIds = PATTERNS.map((pattern) => pattern.id).filter((id) => id !== HERO_ID).sort();

function pageWith(type: string, content: unknown, shell: Record<string, unknown> = SECTION_SHELL_DEFAULTS) {
  return { order: ["one"], sections: { one: { type, settings: { content, ...shell } } } };
}

describe("settings-driven sections", () => {
  it("has a content schema and a fixture for every pattern except the hero, and no extras", () => {
    expect([...CONTENT_SECTION_TYPES].sort()).toEqual(patternIds);
    expect(Object.keys(SECTION_FIXTURES).sort()).toEqual(patternIds);
    expect(Object.keys(SECTION_CONTENT_SCHEMAS).sort()).toEqual(patternIds);
  });

  for (const type of patternIds) {
    it(`${type}: accepts valid content with the shell defaults, and rejects extra keys, empty required text and oversized text`, () => {
      const content = SECTION_FIXTURES[type] ?? {};
      expect(PageConfigSchema.safeParse(pageWith(type, content)).success).toBe(true);
      expect(PageConfigSchema.safeParse(pageWith(type, { ...content, injected: "x" })).success).toBe(false);
      const [firstKey] = Object.keys(content);
      const firstValue = firstKey ? content[firstKey] : undefined;
      if (typeof firstValue === "string") {
        expect(PageConfigSchema.safeParse(pageWith(type, { ...content, [firstKey ?? ""]: "" })).success).toBe(false);
        expect(PageConfigSchema.safeParse(pageWith(type, { ...content, [firstKey ?? ""]: "x".repeat(2000) })).success).toBe(false);
      }
    });
  }

  it("validates the shell groups and an unknown section type", () => {
    const content = SECTION_FIXTURES["promo.bar"];
    const shell = (overrides: Record<string, unknown>) => ({ ...SECTION_SHELL_DEFAULTS, ...overrides });
    expect(PageConfigSchema.safeParse(pageWith("promo.bar", content, shell({ layout: { spacing: "spacious", width: "contained" }, style: { tone: "inverted" }, animation: { entrance: "rise", speed: "slow" } }))).success).toBe(true);
    expect(PageConfigSchema.safeParse(pageWith("promo.bar", content, shell({ layout: { spacing: "huge", width: "full" } }))).success).toBe(false);
    expect(PageConfigSchema.safeParse(pageWith("promo.bar", content, shell({ style: { tone: "#ff0000" } }))).success).toBe(false);
    expect(PageConfigSchema.safeParse(pageWith("promo.bar", content, shell({ animation: { entrance: "spin" } }))).success).toBe(false);
    expect(PageConfigSchema.safeParse(pageWith("promo.bar", content, shell({ extra: {} }))).success).toBe(false);
    expect(PageConfigSchema.safeParse(pageWith("not.a.section", content)).success).toBe(false);
  });

  it("keeps the list-size caps, so nothing in a page can grow without limit", () => {
    const products = Array.from({ length: 25 }, (_, index) => ({ id: `p${index}`, href: "/p", name: "N", image: { alt: "a" }, price: "$1" }));
    expect(PageConfigSchema.safeParse(pageWith("commerce.product-rail", { heading: "Rail", products })).success).toBe(false);
    expect(PageConfigSchema.safeParse(pageWith("commerce.product-rail", { heading: "Rail", products: products.slice(0, 24) })).success).toBe(true);
  });

  it("the generated registry has exactly one lazy entry per section type, with the manifest's file and export", () => {
    const registry = readFileSync(path.resolve(import.meta.dir, "../patterns/page/section-registry.generated.tsx"), "utf8");
    const entries = [...registry.matchAll(/^  "([^"]+)": dynamic\(\(\) => import\("@\/components\/patterns\/([^"]+)"\)\.then\(\(loaded\) => loaded\.(\w+) as unknown/gm)];
    expect(entries.map((entry) => entry[1]).sort()).toEqual(patternIds);
    for (const [, id, modulePath, exportName] of entries) {
      const pattern = PATTERNS.find((candidate) => candidate.id === id);
      expect(pattern?.file.replace(/\.tsx?$/, "")).toBe(modulePath ?? "");
      expect(pattern?.exportName).toBe(exportName ?? "");
    }
  });

  it("every tone captures exactly the variables the inner element applies, and default changes nothing", () => {
    const applied = new Set(Object.values(TONE_APPLY).map((value) => /var\((--tone-[a-z-]+)\)/.exec(value)?.[1]));
    expect(SHELL_TONES.every((tone) => tone in TONE_CAPTURE)).toBe(true);
    expect(Object.keys(TONE_CAPTURE.default)).toEqual([]);
    for (const tone of ["muted", "inverted", "primary"] as const) expect(new Set(Object.keys(TONE_CAPTURE[tone]))).toEqual(applied);
    expect(TONE_CAPTURE.inverted["--tone-background"]).toBe("var(--foreground)");
    expect(TONE_CAPTURE.inverted["--tone-foreground"]).toBe("var(--background)");
    expect(Object.values(TONE_CAPTURE.inverted).join(" ")).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});
