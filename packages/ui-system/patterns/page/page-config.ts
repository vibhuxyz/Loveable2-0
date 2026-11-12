import { z } from "zod";
import { HeroCinematicSettingsSchema } from "../hero/cinematic-hero.settings";

const MAX_SECTIONS_PER_PAGE = 40;
const MAX_SECTION_ID_CHARS = 60;
const SECTION_ID_PATTERN = /^[a-z][a-z0-9-]*$/;

const SectionIdSchema = z.string().max(MAX_SECTION_ID_CHARS).regex(SECTION_ID_PATTERN);

export const PageSectionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("hero.cinematic"),
    settings: HeroCinematicSettingsSchema,
  }),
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

export type PageSection = z.infer<typeof PageSectionSchema>;
export type PageConfig = z.infer<typeof PageConfigSchema>;
