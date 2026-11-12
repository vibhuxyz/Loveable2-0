#!/usr/bin/env bun
import path from "node:path";
import { THEME_FONTS } from "@repo/contracts";

const OUTPUT = path.resolve(import.meta.dir, "../patterns/page/theme-fonts.generated.ts");

const rows = Object.entries(THEME_FONTS)
  .map(([name, font]) => `  ${JSON.stringify(name)}: { weights: ${JSON.stringify(font.weights)}, category: ${JSON.stringify(font.category)} },`)
  .join("\n");

const contents = `export const THEME_FONTS = {\n${rows}\n} as const;\n\nexport type ThemeFontName = keyof typeof THEME_FONTS;\n\nexport const THEME_FONT_NAMES = Object.keys(THEME_FONTS) as [ThemeFontName, ...ThemeFontName[]];\n`;

await Bun.write(OUTPUT, contents);
console.log("  ✓ patterns/page/theme-fonts.generated.ts");
