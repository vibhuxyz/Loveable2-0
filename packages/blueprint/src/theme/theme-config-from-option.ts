import type { ThemeOption } from "@repo/contracts";
import type { ThemeConfig } from "@repo/ui-system/theme-config";

const RADIUS_FROM_OPTION = {
  none: "square",
  sm: "soft",
  md: "soft",
  lg: "pill",
  full: "pill",
} as const satisfies Record<ThemeOption["radius"], ThemeConfig["radius"]>;

export interface ThemeConfigOptions {
  readonly motionSpeed: ThemeConfig["motionSpeed"];
}

export function themeConfigFromOption(theme: ThemeOption, options: ThemeConfigOptions): ThemeConfig {
  return {
    mood: theme.mood,
    palette: theme.palette,
    fonts: theme.fonts,
    radius: RADIUS_FROM_OPTION[theme.radius],
    motionSpeed: options.motionSpeed,
  };
}
