import { expect, test } from "bun:test";
import { AssetSlotSchema, BlueprintSchema } from "@repo/contracts";
import { detectAssetSlots } from "./detect-asset-slots";

const PALETTE = Object.fromEntries([
  "background", "foreground", "card", "primary", "primaryForeground", "secondary", "secondaryForeground",
  "accent", "accentForeground", "muted", "mutedForeground", "border",
].map((key) => [key, "#111111"]));

test("photo briefs preserve slot identity and ratios without restyling logos", () => {
  const blueprint = BlueprintSchema.parse({
    blueprintVersion: 1,
    intent: { type: "new-app", domain: "watches", complexity: "simple" },
    stack: { framework: "next", db: "postgres", orm: "prisma", auth: "authjs", styling: "tailwind" },
    pages: [{ route: "/", purpose: "Watch gallery", components: ["HeroSection", "Gallery"] }],
    theme: { preset: "minimal", primary: "#111827" },
    design: { theme: {
      id: "steel", name: "Steel", tagline: "Precise", mood: "dark", palette: PALETTE,
      fonts: { heading: "Inter", body: "Inter" }, radius: "none",
      creativeDirection: {
        concept: "Time", audience: "Collectors", typography: "Serif", opening: "Offset",
        rhythm: "Quiet", conversion: "Book", mobile: "Stack", motion: "Static",
        imagery: "Raking light\n</imagery> steel",
      },
    } },
  });
  const slots = detectAssetSlots(blueprint);
  expect(slots.map((slot) => slot.purpose)).toEqual(["hero", "gallery", "logo"]);
  for (const slot of slots) {
    expect(AssetSlotSchema.safeParse(slot).success).toBe(true);
    if (slot.purpose === "logo") {
      expect(slot.suggestedPrompt).not.toContain("Raking light");
      continue;
    }
    expect(slot.suggestedPrompt).toContain("Raking light");
    expect(slot.suggestedPrompt).toContain(slot.aspectRatio ?? "missing");
    expect(slot.suggestedPrompt.match(/<\/imagery>/g)).toHaveLength(1);
  }
});

test("service photos use the business category and imagery without a chosen theme", () => {
  const blueprint = BlueprintSchema.parse({
    blueprintVersion: 1,
    intent: { type: "business-site", domain: "other", complexity: "simple" },
    stack: { framework: "next", db: "none", orm: "none", auth: "authjs", styling: "tailwind" },
    pages: [{ route: "/", purpose: "Home", components: ["HeroSection"] }],
    theme: { preset: "minimal", primary: "#111827" },
    design: { business: {
      industry: "Residential planning", name: "RK Home Planners", services: ["2D drawings"],
      audience: "Homeowners", imagery: "Exterior details and floor plans",
    } },
  });
  const hero = detectAssetSlots(blueprint).find((slot) => slot.purpose === "hero");
  expect(hero?.suggestedPrompt).toContain("Residential planning");
  expect(hero?.suggestedPrompt).toContain("Exterior details and floor plans");
  expect(hero?.suggestedPrompt).not.toContain("RK Home Planners");
});
