import { describe, expect, it } from "bun:test";
import { THEME_FONTS as CONTRACT_FONTS, fontStack, googleFontsUrl, type ThemeFontName } from "@repo/contracts";
import { DEFAULT_THEME_CONFIG, ThemeConfigSchema } from "../patterns/page/theme-config";
import { runtimeThemeCss, themeFontsHref } from "../patterns/page/theme-css";
import { THEME_FONTS } from "../patterns/page/theme-fonts.generated";

const fontNames = Object.keys(CONTRACT_FONTS) as ThemeFontName[];

describe("delivered theme fonts", () => {
  it("match the contracts font table exactly, so run bun run emit:fonts after changing it", () => {
    expect(THEME_FONTS).toEqual(CONTRACT_FONTS);
  });

  it("build the same Google Fonts URL as contracts for every pair of fonts", () => {
    for (const heading of fontNames) {
      const body = fontNames[(fontNames.indexOf(heading) + 3) % fontNames.length] ?? heading;
      expect(themeFontsHref({ heading, body })).toBe(googleFontsUrl([heading, body]));
    }
    expect(themeFontsHref({ heading: "Inter", body: "Inter" })).toBe(googleFontsUrl(["Inter"]));
  });
});

describe("runtimeThemeCss", () => {
  it("uses contracts' font stacks and the palette values", () => {
    const theme = { ...DEFAULT_THEME_CONFIG, fonts: { heading: "Playfair Display", body: "Lora" } } as const;
    const css = runtimeThemeCss(theme);
    expect(css).toContain(`font-family: ${fontStack("Lora")};`);
    expect(css).toContain(`font-family: ${fontStack("Playfair Display")};`);
    expect(css).toContain(`--primary: ${DEFAULT_THEME_CONFIG.palette.primary};`);
  });

  it("forces regular weight on single-weight heading fonts only", () => {
    const single = runtimeThemeCss({ ...DEFAULT_THEME_CONFIG, fonts: { heading: "Bebas Neue", body: "Inter" } });
    expect(single).toContain("font-weight: 400;");
    expect(runtimeThemeCss(DEFAULT_THEME_CONFIG)).not.toContain("font-weight: 400;");
  });

  it("is deterministic and overrides :root with higher specificity so import order cannot matter", () => {
    expect(runtimeThemeCss(DEFAULT_THEME_CONFIG)).toBe(runtimeThemeCss(DEFAULT_THEME_CONFIG));
    expect(runtimeThemeCss(DEFAULT_THEME_CONFIG)).toStartWith(":root:root {");
  });
});

describe("ThemeConfigSchema", () => {
  it("accepts the default theme and rejects bad colours and unknown fonts", () => {
    expect(ThemeConfigSchema.safeParse(DEFAULT_THEME_CONFIG).success).toBe(true);
    const badColour = { ...DEFAULT_THEME_CONFIG, palette: { ...DEFAULT_THEME_CONFIG.palette, primary: "blue" } };
    expect(ThemeConfigSchema.safeParse(badColour).success).toBe(false);
    const badFont = { ...DEFAULT_THEME_CONFIG, fonts: { heading: "Comic Sans", body: "Inter" } };
    expect(ThemeConfigSchema.safeParse(badFont).success).toBe(false);
  });
});
