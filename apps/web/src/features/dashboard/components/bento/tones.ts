export type BentoTone = "surface" | "lime" | "cream" | "forest";

export interface ToneClasses {
  readonly tile: string;
  readonly iconBox: string;
  readonly muted: string;
}

const TONE_CLASSES = {
  surface: { tile: "border border-border/60 bg-surface text-foreground", iconBox: "border-lime/30 bg-lime/10 text-lime", muted: "text-muted" },
  forest: { tile: "bg-forest text-foreground", iconBox: "border-lime/30 bg-lime/10 text-lime", muted: "text-foreground-secondary" },
  lime: { tile: "bg-lime text-black", iconBox: "border-black/15 bg-black/10 text-black", muted: "text-black/60" },
  cream: { tile: "bg-cream text-black", iconBox: "border-black/15 bg-black/10 text-black", muted: "text-black/60" },
} as const satisfies Record<BentoTone, ToneClasses>;

export function toneClasses(tone: BentoTone): ToneClasses {
  return TONE_CLASSES[tone];
}
