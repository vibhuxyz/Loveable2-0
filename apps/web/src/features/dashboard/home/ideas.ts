import { Layers, Smartphone, Video } from "lucide-react";

export const MODES = [
  { label: "Web app", icon: Layers, prefix: "" },
  { label: "Mobile web", icon: Smartphone, prefix: "Build a mobile-first responsive web app. " },
  { label: "Video site", icon: Video, prefix: "Build a video showcase website. " },
] as const;

export const IDEAS = [
  ["Wholesale order form for an indie food brand", "Digital menu for a coffee shop",
    "Client gallery for a wedding photographer", "Directory site for cafes in a city", "Listing site for a real estate agent"],
  ["Portfolio for a product designer", "Wedding invitation with a floral theme",
    "Travel journal for my road trips", "Website for a boutique hotel", "Media kit for a food creator"],
  ["Business card for my home planning studio", "Restaurant with a dinner menu",
    "Birthday invitation for a garden party", "Personal profile with public links", "Showcase for my short films"],
] as const;

export const MAX_PROMPT_LENGTH = 4000;
const MAX_NAME_LENGTH = 55;

export function projectName(prompt: string) {
  const name = prompt.trim().replace(/^(?:build|create|make|design)\s+(?:(?:me|us)\s+)?(?:an?\s+)?/i, "");
  return name.replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH).trim() || "New project";
}
