import type { SectionStyle } from "./section-shell-settings";

export type ToneVariables = Readonly<Record<string, string>>;

const MIX = "in oklab";

export const TONE_CAPTURE = {
  default: {},
  muted: {
    "--tone-background": "var(--muted)",
    "--tone-foreground": "var(--foreground)",
    "--tone-card": "var(--background)",
    "--tone-muted": "var(--background)",
    "--tone-muted-foreground": "var(--muted-foreground)",
    "--tone-border": "var(--border)",
  },
  inverted: {
    "--tone-background": "var(--foreground)",
    "--tone-foreground": "var(--background)",
    "--tone-card": `color-mix(${MIX}, var(--foreground) 92%, var(--background))`,
    "--tone-muted": `color-mix(${MIX}, var(--foreground) 88%, var(--background))`,
    "--tone-muted-foreground": `color-mix(${MIX}, var(--background) 65%, var(--foreground))`,
    "--tone-border": `color-mix(${MIX}, var(--background) 18%, var(--foreground))`,
  },
  primary: {
    "--tone-background": "var(--primary)",
    "--tone-foreground": "var(--primary-foreground)",
    "--tone-card": `color-mix(${MIX}, var(--primary) 92%, var(--primary-foreground))`,
    "--tone-muted": `color-mix(${MIX}, var(--primary) 85%, var(--primary-foreground))`,
    "--tone-muted-foreground": `color-mix(${MIX}, var(--primary-foreground) 75%, var(--primary))`,
    "--tone-border": `color-mix(${MIX}, var(--primary-foreground) 25%, var(--primary))`,
  },
} as const satisfies Record<SectionStyle["tone"], ToneVariables>;

export const TONE_APPLY: ToneVariables = {
  "--background": "var(--tone-background)",
  "--foreground": "var(--tone-foreground)",
  "--card": "var(--tone-card)",
  "--card-foreground": "var(--tone-foreground)",
  "--muted": "var(--tone-muted)",
  "--muted-foreground": "var(--tone-muted-foreground)",
  "--border": "var(--tone-border)",
};
