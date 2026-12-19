export interface NavLink {
  label: string;
  href: string;
  badge?: { label: string; tone: "accent" | "neutral" };
}

export interface QuickPrompt {
  label: string;
  prompt: string;
}

export interface ModelCard {
  name: string;
  copy: string;
  task: string;
  pill: string;
  pillTone: "premium" | "accent" | "neutral";
  glyph: string;
  tint: string;
}

export interface PlatformFeature {
  tag: string;
  name: string;
  copy: string;
  meta: string;
}
