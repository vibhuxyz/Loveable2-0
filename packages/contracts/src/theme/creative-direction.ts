import { z } from "zod";
import { SectionPurpose } from "../section-plan.schema";

export const MAX_DIRECTION_CHARS = 120;
const DirectionLine = z.string().trim().min(1).max(MAX_DIRECTION_CHARS);

const MAX_SECTION_OVERRIDES = 4;
const SectionOverrides = z.partialRecord(SectionPurpose, DirectionLine)
  .refine((value) => Object.keys(value).length <= MAX_SECTION_OVERRIDES);

export const CreativeDirectionSchema = z.object({
  concept: DirectionLine,
  audience: DirectionLine,
  typography: DirectionLine,
  opening: DirectionLine,
  rhythm: DirectionLine,
  conversion: DirectionLine,
  imagery: DirectionLine,
  mobile: DirectionLine,
  motion: DirectionLine,
  sections: SectionOverrides.optional().catch(undefined),
});

export type CreativeDirection = z.infer<typeof CreativeDirectionSchema>;
