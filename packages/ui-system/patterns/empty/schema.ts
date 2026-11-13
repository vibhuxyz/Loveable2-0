import { z } from "zod";
import { BODY_CHARS, EYEBROW_CHARS, HEADING_CHARS, LinkSchema, text } from "@/components/patterns/page/content/shared";

export const EmptyStateContentSchema = z.strictObject({
  variant: z.enum(["inbox", "search", "cart"]),
  eyebrow: text(EYEBROW_CHARS).optional(),
  heading: text(HEADING_CHARS),
  body: text(BODY_CHARS),
  action: LinkSchema.optional(),
  secondaryAction: LinkSchema.optional(),
});

export type EmptyStateContent = z.infer<typeof EmptyStateContentSchema>;
