import type { ThemeConfig } from "./theme-config";
import { THEME_FONTS, type ThemeFontName } from "./theme-fonts.generated";

const GOOGLE_FONTS_ORIGIN = "https://fonts.googleapis.com/css2";
const SINGLE_WEIGHT = "400";

const RADIUS_REM = {
  square: "0rem",
  soft: "0.625rem",
  pill: "1.5rem",
} as const satisfies Record<ThemeConfig["radius"], string>;

function familyParam(name: ThemeFontName): string {
  return `family=${name.replaceAll(" ", "+")}:wght@${THEME_FONTS[name].weights}`;
}

function fontStack(name: ThemeFontName): string {
  return `"${name}", ${THEME_FONTS[name].category}`;
}

export function themeFontsHref(fonts: ThemeConfig["fonts"]): string {
  const unique = [...new Set([fonts.heading, fonts.body])];
  return `${GOOGLE_FONTS_ORIGIN}?${unique.map(familyParam).join("&")}&display=swap`;
}

function headingWeightRule(heading: ThemeFontName): string {
  return THEME_FONTS[heading].weights === SINGLE_WEIGHT ? "\n  font-weight: 400;" : "";
}

export function runtimeThemeCss(theme: ThemeConfig): string {
  const { palette, fonts } = theme;
  return `:root:root {
  color-scheme: ${theme.mood};
  --radius: ${RADIUS_REM[theme.radius]};
  --background: ${palette.background};
  --foreground: ${palette.foreground};
  --card: ${palette.card};
  --card-foreground: ${palette.foreground};
  --popover: ${palette.card};
  --popover-foreground: ${palette.foreground};
  --primary: ${palette.primary};
  --primary-foreground: ${palette.primaryForeground};
  --secondary: ${palette.secondary};
  --secondary-foreground: ${palette.secondaryForeground};
  --accent: ${palette.accent};
  --accent-foreground: ${palette.accentForeground};
  --muted: ${palette.muted};
  --muted-foreground: ${palette.mutedForeground};
  --border: ${palette.border};
  --input: ${palette.border};
  --ring: ${palette.primary};
}

body {
  font-family: ${fontStack(fonts.body)};
}

h1, h2, h3, h4, h5, h6 {
  font-family: ${fontStack(fonts.heading)};${headingWeightRule(fonts.heading)}
}

::selection {
  background: var(--primary);
  color: var(--primary-foreground);
}
`;
}
