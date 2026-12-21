import { expect, test } from "bun:test";
import { DesignBlockSchema, ThemeOptionSchema } from "@repo/contracts";
import { buildContentPrompt, buildThemesPrompt, parseGeneratedContent, parseGeneratedThemes, presetThemes, themeTurn } from "../src";

const WATCH = {
  concept: "The anatomy of time",
  audience: "Watch collectors",
  typography: "Large serif numerals with quiet captions",
  opening: "Offset the headline against a movement detail",
  rhythm: "Alternate full watches and small annotated details",
  conversion: "One understated appointment link",
  imagery: "Macro steel, raking light, space on the left",
  mobile: "Stack the dial above the title",
  motion: "Fade the detail into the complete watch",
};

test("the model plans distinct compositions around the approved site", () => {
  const prompt = buildThemesPrompt({ prompt: "Luxury watches" });
  expect(prompt).toContain('"creativeDirection"');
  for (const field of Object.keys(WATCH)) expect(prompt).toContain(JSON.stringify(field));
  expect(prompt).toContain("different opening compositions");
});

test("chosen concept survives the intake and blueprint round trip", () => {
  const [base] = presetThemes({ text: "watch shop" });
  const [choice] = parseGeneratedThemes(JSON.stringify({ themes: [{ ...base, creativeDirection: WATCH }] }));
  if (!choice) throw new Error("Expected a valid watch theme");
  const design = DesignBlockSchema.parse({ theme: themeTurn(choice).data.theme });
  expect(design.theme?.creativeDirection).toEqual(WATCH);
});

test("malformed direction leaves the valid legacy theme usable", () => {
  const [base] = presetThemes({ text: "watch shop" });
  for (const creativeDirection of [undefined, {}, { ...WATCH, mobile: " " }, { ...WATCH, motion: "x".repeat(500) }]) {
    const [parsed] = parseGeneratedThemes(JSON.stringify({ themes: [{ ...base, creativeDirection }] }));
    expect(parsed?.name).toBe(base?.name);
    expect(parsed?.creativeDirection).toBeUndefined();
  }
});

test("offline choices vary composition as well as palette", () => {
  const options = presetThemes({ text: "a bakery" });
  expect(new Set(options.map((theme) => theme.creativeDirection?.opening)).size).toBe(options.length);
  for (const theme of options) expect(ThemeOptionSchema.parse(theme).creativeDirection?.audience).toContain("food");
});

test("automatic design includes a concept in the existing planning call", () => {
  const pages = [{ route: "/", purpose: "Watches" }];
  expect(buildContentPrompt("watch shop")).toContain('"creativeDirection"');
  const result = parseGeneratedContent(JSON.stringify({ pages, creativeDirection: WATCH }));
  expect(result.ok && result.content.creativeDirection).toEqual(WATCH);
  const legacy = parseGeneratedContent(JSON.stringify({ pages, creativeDirection: "bad" }));
  expect(legacy.ok && legacy.content.creativeDirection).toBeUndefined();
});
