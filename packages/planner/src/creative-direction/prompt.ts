import { MAX_DIRECTION_CHARS, type CreativeDirection } from "@repo/contracts";

export const DIRECTION_FIELDS = {
  concept: "a memorable visual idea specific to the business",
  audience: "who the visitor is and their goal",
  typography: "display scale, wrapping and supporting type hierarchy",
  opening: "first focal point, grid, placement and negative space",
  rhythm: "how supporting sections change scale and density",
  conversion: "placement and emphasis of the approved primary action",
  imagery: "subject, crop, light and space for copy in planned photos",
  mobile: "how to recompose the focal point and action for touch",
  motion: "one purposeful transform or opacity cue, or static",
  sections: { story: "a specific composition for a planned section, keyed by its purpose" },
} satisfies Record<keyof CreativeDirection, string | Record<string, string>>;

export const SECTION_GUIDE = "For sections, provide up to four distinct layout treatments for existing purposes only. Use keys hero, features, product-showcase, gallery, portfolio, story, pricing, faq, contact, form or cta. Omit sections if none apply.";

export const CREATIVE_BRIEF = [
  SECTION_GUIDE,
  "Choose the creative concept before styling components. Give the options different opening compositions, narrative rhythms and visual ideas even in grayscale.",
  "Make the concept visible in the theme name, tagline and summary. Use donts to identify specific visual clichés to avoid.",
  "Respect approved sections, assets, facts and actions. For utility screens prioritize the main task and readable data. Never require decorative imagery.",
  `Include creativeDirection in each theme. Each text value must be a single line of at most ${MAX_DIRECTION_CHARS} characters.`,
].join("\n");
