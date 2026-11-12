import { z } from "zod";
import { MOTION_SPEEDS } from "../shared/motion";
import { RADII } from "../shared/radius";
import { THEME_FONT_NAMES } from "./theme-fonts.generated";

const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const ThemePaletteSchema = z.strictObject({
  background: HexColorSchema,
  foreground: HexColorSchema,
  card: HexColorSchema,
  primary: HexColorSchema,
  primaryForeground: HexColorSchema,
  secondary: HexColorSchema,
  secondaryForeground: HexColorSchema,
  accent: HexColorSchema,
  accentForeground: HexColorSchema,
  muted: HexColorSchema,
  mutedForeground: HexColorSchema,
  border: HexColorSchema,
});

export const ThemeConfigSchema = z.strictObject({
  mood: z.enum(["light", "dark"]),
  palette: ThemePaletteSchema,
  fonts: z.strictObject({
    heading: z.enum(THEME_FONT_NAMES),
    body: z.enum(THEME_FONT_NAMES),
  }),
  radius: z.enum(RADII),
  motionSpeed: z.enum(MOTION_SPEEDS),
});

export type ThemePalette = z.infer<typeof ThemePaletteSchema>;
export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  mood: "light",
  palette: {
    background: "#ffffff",
    foreground: "#0a0a0a",
    card: "#ffffff",
    primary: "#2563eb",
    primaryForeground: "#fafafa",
    secondary: "#f4f4f5",
    secondaryForeground: "#18181b",
    accent: "#f4f4f5",
    accentForeground: "#18181b",
    muted: "#f4f4f5",
    mutedForeground: "#71717a",
    border: "#e4e4e7",
  },
  fonts: { heading: "Inter", body: "Inter" },
  radius: "square",
  motionSpeed: "normal",
};
