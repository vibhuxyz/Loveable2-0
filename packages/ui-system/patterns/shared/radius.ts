export const RADII = ["square", "soft", "pill"] as const;

export type Radius = (typeof RADII)[number];

export const RADIUS_CLASS = {
  square: "rounded-none",
  soft: "rounded-md",
  pill: "rounded-full",
} as const satisfies Record<Radius, string>;
