import { z } from "zod";
import { HEADING_CHARS, LinkSchema, MediaImageSchema, text } from "./shared";

const MAX_ITEMS = 40;
const MAX_GROUPS = 8;
const MAX_GROUP_ITEMS = 16;

export const CATEGORY_VARIANTS = ["showcase", "strip", "plates", "scroller", "tiles", "grouped"] as const;

const CategoryItemSchema = z.strictObject({
  label: text(40),
  href: text(500),
  image: MediaImageSchema,
  badge: text(16).optional(),
});

export const CategoriesContentSchema = z.strictObject({
  variant: z.enum(CATEGORY_VARIANTS),
  heading: text(HEADING_CHARS).optional(),
  subheading: text(160).optional(),
  viewAll: LinkSchema.optional(),
  items: z.array(CategoryItemSchema).max(MAX_ITEMS).optional(),
  groups: z.array(z.strictObject({ title: text(60), items: z.array(CategoryItemSchema).max(MAX_GROUP_ITEMS) })).max(MAX_GROUPS).optional(),
});
