import { describe, expect, test } from "bun:test";
import { presetThemes } from "@repo/planner";
import { runtimeThemeCss } from "@repo/ui-system/theme-css";
import { themeCss } from "../src/theme/theme-css";
import { themeConfigFromOption } from "../src/theme/theme-config-from-option";

const ROOT_BLOCK = /:root(?::root)? \{([^}]*)\}/;
const VARIABLE_LINE = /^\s*(--[a-z-]+): ([^;]+);$/gm;
const FONT_FAMILY_LINE = /^\s*font-family: ([^;]+);$/gm;
const EXCLUDED_FROM_PARITY = new Set(["--radius"]);

function rootVariables(css: string): Map<string, string> {
  const block = ROOT_BLOCK.exec(css)?.[1] ?? "";
  const entries = [...block.matchAll(VARIABLE_LINE)].flatMap((match) => {
    const [, name, value] = match;
    return name && value && !EXCLUDED_FROM_PARITY.has(name) ? [[name, value] as const] : [];
  });
  return new Map(entries);
}

function fontFamilies(css: string): string[] {
  return [...css.matchAll(FONT_FAMILY_LINE)].map((match) => match[1] ?? "");
}

const themes = presetThemes({ text: "a bakery" });

describe("runtime theme CSS matches the generated theme.css", () => {
  test("every preset theme gets the same colour variables and font families", () => {
    expect(themes.length).toBeGreaterThan(0);
    for (const theme of themes) {
      const runtime = runtimeThemeCss(themeConfigFromOption(theme, { motionSpeed: "normal" }));
      const generated = themeCss(theme);
      expect(rootVariables(runtime)).toEqual(rootVariables(generated));
      expect(fontFamilies(runtime)).toEqual(fontFamilies(generated));
      expect(runtime.includes(`color-scheme: ${theme.mood};`)).toBe(true);
    }
  });
});

describe("themeConfigFromOption", () => {
  test("maps radius onto the three section radii and keeps palette and fonts", () => {
    const theme = themes[0];
    if (!theme) throw new Error("no preset theme");
    const config = themeConfigFromOption({ ...theme, radius: "lg" }, { motionSpeed: "fast" });
    expect(config).toEqual({ mood: theme.mood, palette: theme.palette, fonts: theme.fonts, radius: "pill", motionSpeed: "fast" });
    expect(themeConfigFromOption({ ...theme, radius: "none" }, { motionSpeed: "fast" }).radius).toBe("square");
  });
});
