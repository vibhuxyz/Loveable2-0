import { z } from "zod";
import { BODY_CHARS, EYEBROW_CHARS, HEADING_CHARS, LinkSchema, MAX_ITEMS, MediaImageSchema, STATEMENT_CHARS, text } from "./shared";

const MAX_BENTO_ITEMS = 7;
const MAX_FOOTER_COLUMNS = 5;
const MAX_FOOTER_LINKS = 10;
const MAX_NAV_LINKS = 10;
const MAX_HERO_ITEMS = 8;
const MAX_ROTATING_WORDS = 8;
const MAX_META = 4;

export const BentoContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  heading: text(HEADING_CHARS),
  items: z
    .array(z.strictObject({ title: text(HEADING_CHARS), body: text(BODY_CHARS), size: z.enum(["large", "wide", "tall", "small"]), image: MediaImageSchema.optional() }))
    .min(1)
    .max(MAX_BENTO_ITEMS),
});

export const ClosingCtaContentSchema = z.strictObject({
  heading: text(HEADING_CHARS),
  highlight: text(60).optional(),
  body: text(BODY_CHARS).optional(),
  action: LinkSchema,
  secondary: LinkSchema.optional(),
  hasAmbient: z.boolean().optional(),
});

export const FooterContentSchema = z.strictObject({
  brand: text(60),
  statement: text(STATEMENT_CHARS),
  columns: z.array(z.strictObject({ title: text(60), links: z.array(LinkSchema).max(MAX_FOOTER_LINKS) })).max(MAX_FOOTER_COLUMNS),
  legal: text(200),
});

export const FaqContentSchema = z.strictObject({
  heading: text(HEADING_CHARS),
  items: z.array(z.strictObject({ question: text(200), answer: text(BODY_CHARS) })).min(1).max(MAX_ITEMS),
});

export const OverlayNavContentSchema = z.strictObject({
  brand: text(60),
  links: z.array(LinkSchema).min(1).max(MAX_NAV_LINKS),
  contact: LinkSchema.optional(),
  meta: text(120).optional(),
  homeHref: text(500).optional(),
});

export const HeroEditorialContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS),
  title: text(HEADING_CHARS),
  intro: text(BODY_CHARS),
  image: MediaImageSchema,
  action: LinkSchema.optional(),
  meta: z.array(z.strictObject({ label: text(40), value: text(80) })).max(MAX_META).optional(),
});

export const HeroPlaygroundContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  title: text(HEADING_CHARS),
  intro: text(BODY_CHARS).optional(),
  items: z.array(z.strictObject({ id: text(60), label: text(60), image: MediaImageSchema })).min(1).max(MAX_HERO_ITEMS),
  action: LinkSchema.optional(),
});

export const HeroSpotlightContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  titleStart: text(HEADING_CHARS),
  rotatingWords: z.array(text(40)).min(1).max(MAX_ROTATING_WORDS),
  description: text(BODY_CHARS),
  primaryAction: LinkSchema,
  secondaryAction: LinkSchema.optional(),
});

