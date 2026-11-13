import { z } from "zod";
import { BODY_CHARS, EYEBROW_CHARS, HEADING_CHARS, LinkSchema, MediaImageSchema, text } from "./shared";

const MAX_SLIDES = 12;
const MAX_BADGES = 3;

export const CAROUSEL_VARIANTS = ["hero", "hero-thumbs", "circle", "rail", "stories", "banners"] as const;
export const STRIP_TONES = ["success", "primary", "danger", "warning"] as const;

const SlideSchema = z.strictObject({
  title: text(HEADING_CHARS),
  subtitle: text(160).optional(),
  body: text(BODY_CHARS).optional(),
  image: MediaImageSchema,
  action: LinkSchema.optional(),
  align: z.enum(["start", "end"]).optional(),
  meta: text(80).optional(),
  price: text(40).optional(),
  compareAtPrice: text(40).optional(),
  discountLabel: text(40).optional(),
  badges: z.array(text(24)).max(MAX_BADGES).optional(),
  isUnavailable: z.boolean().optional(),
  quote: text(300).optional(),
  author: z.strictObject({ name: text(40), meta: text(60).optional(), avatarSrc: text(500).optional() }).optional(),
  rating: z.number().min(0).max(5).optional(),
  ratingLabel: text(40).optional(),
  tag: text(40).optional(),
  sponsor: z.strictObject({ name: text(40), logoSrc: text(500).optional() }).optional(),
});

export const CarouselContentSchema = z.strictObject({
  variant: z.enum(CAROUSEL_VARIANTS),
  eyebrow: text(EYEBROW_CHARS).optional(),
  heading: text(HEADING_CHARS).optional(),
  viewAll: LinkSchema.optional(),
  isAutoPlay: z.boolean().optional(),
  intervalSeconds: z.number().int().min(3).max(20).optional(),
  strip: z.array(z.strictObject({ title: text(40), body: text(60), tone: z.enum(STRIP_TONES) })).max(4).optional(),
  slides: z.array(SlideSchema).min(1).max(MAX_SLIDES),
});
