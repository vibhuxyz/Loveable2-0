export const CREATIVE_CHOICE_NEEDS = {
  design: "design-choice",
  images: "image-choice",
} as const;

export type CreativeChoiceNeed = (typeof CREATIVE_CHOICE_NEEDS)[keyof typeof CREATIVE_CHOICE_NEEDS];

export const CHOOSE_MYSELF_OPTION = "I'll choose";
export const DECIDE_FOR_ME_OPTION = "Decide for me";

export const SKIPPED_ANSWER = "skip";

export const IMAGE_CHOICE_KEY = "imageChoice";
export const IMAGE_CHOICE_AUTO = "auto";
export const IMAGE_CHOICE_MANUAL = "manual";
export const IMAGE_CHOICES = [IMAGE_CHOICE_AUTO, IMAGE_CHOICE_MANUAL] as const;

export type ImageChoice = (typeof IMAGE_CHOICES)[number];
