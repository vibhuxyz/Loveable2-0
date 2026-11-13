import { z } from "zod";
import { HeroCinematicSettingsSchema } from "../hero/cinematic-hero.settings";
import { CONTENT_SECTION_SCHEMAS } from "./sections";

const MAX_SECTIONS_PER_PAGE = 40;
const MAX_SECTION_ID_CHARS = 60;
const SECTION_ID_PATTERN = /^[a-z][a-z0-9-]*$/;
export const HERO_SECTION_TYPE = "hero.cinematic";

const SectionIdSchema = z.string().max(MAX_SECTION_ID_CHARS).regex(SECTION_ID_PATTERN);

const HeroSectionSchema = z.strictObject({
  type: z.literal(HERO_SECTION_TYPE),
  settings: HeroCinematicSettingsSchema,
});

export const PageSectionSchema = z.discriminatedUnion("type", [HeroSectionSchema, ...CONTENT_SECTION_SCHEMAS] as unknown as [
  typeof HeroSectionSchema,
  ...typeof CONTENT_SECTION_SCHEMAS,
]);

function hasUniqueIds(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

export const PageConfigSchema = z
  .strictObject({
    order: z
      .array(SectionIdSchema)
      .max(MAX_SECTIONS_PER_PAGE)
      .refine(hasUniqueIds, { message: "Section ids in order must be unique" }),
    sections: z
      .record(SectionIdSchema, PageSectionSchema)
      .refine((sections) => Object.keys(sections).length <= MAX_SECTIONS_PER_PAGE, {
        message: `A page has at most ${MAX_SECTIONS_PER_PAGE} sections`,
      }),
  })
  .refine((page) => page.order.every((id) => id in page.sections), {
    message: "Every id in order must name a section",
    path: ["order"],
  });

export type HeroSection = z.infer<typeof HeroSectionSchema>;
export type PageSection = z.infer<typeof PageSectionSchema>;
export type PageConfig = z.infer<typeof PageConfigSchema>;

export function isHeroSection(section: PageSection): section is HeroSection {
  return section.type === HERO_SECTION_TYPE;
}
