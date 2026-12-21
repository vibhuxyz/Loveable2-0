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
  task: "Build" | "Agent" | "Fast" | "Database" | "Design" | "Testing";
  pill: string;
  pillTone: "premium" | "accent" | "neutral";
  tint: string;
}
