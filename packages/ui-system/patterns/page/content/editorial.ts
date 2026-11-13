import { z } from "zod";
import { BODY_CHARS, EYEBROW_CHARS, HEADING_CHARS, LinkSchema, MAX_ITEMS, MediaImageSchema, STATEMENT_CHARS, text } from "./shared";

const MAX_STATS = 6;
const MAX_FACTS = 8;
const MAX_CHAPTERS = 8;
const MAX_WORDS = 20;
const MAX_QUOTES = 8;
const MAX_STAT_VALUE = 1_000_000_000;

const StatSchema = z.strictObject({ value: z.number().min(0).max(MAX_STAT_VALUE), suffix: text(8).optional(), label: text(60) });

export const GalleryEditorialContentSchema = z.strictObject({
  heading: text(HEADING_CHARS).optional(),
  items: z.array(z.strictObject({ title: text(HEADING_CHARS), image: MediaImageSchema, href: text(500).optional(), caption: text(160).optional() })).min(1).max(MAX_ITEMS),
  layout: z.enum(["rail", "staggered"]).optional(),
});

export const StickyStoryContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  heading: text(HEADING_CHARS),
  steps: z.array(z.strictObject({ title: text(HEADING_CHARS), body: text(BODY_CHARS), image: MediaImageSchema })).min(1).max(MAX_CHAPTERS),
});

export const SplitStoryContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  title: text(HEADING_CHARS),
  body: text(BODY_CHARS),
  image: MediaImageSchema,
  imageSide: z.enum(["left", "right"]).optional(),
  stats: z.array(StatSchema).max(MAX_STATS).optional(),
});

export const ManifestoContentSchema = z.strictObject({ eyebrow: text(EYEBROW_CHARS).optional(), statement: text(STATEMENT_CHARS) });

export const MarqueeBandContentSchema = z.strictObject({ words: z.array(text(40)).min(1).max(MAX_WORDS), label: text(80) });

export const CollageContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  heading: text(HEADING_CHARS),
  body: text(BODY_CHARS).optional(),
  images: z.array(z.strictObject({ image: MediaImageSchema, caption: text(160).optional() })).min(1).max(MAX_ITEMS),
  isInteractive: z.boolean().optional(),
  hasGrain: z.boolean().optional(),
});

export const CaseStudyContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  title: text(HEADING_CHARS),
  cover: MediaImageSchema,
  facts: z.array(z.strictObject({ label: text(40), value: text(120) })).max(MAX_FACTS),
  chapters: z.array(z.strictObject({ title: text(HEADING_CHARS), body: text(BODY_CHARS) })).min(1).max(MAX_CHAPTERS),
  details: z.array(MediaImageSchema).max(MAX_ITEMS).optional(),
  next: LinkSchema.optional(),
});

export const ExpandStatementContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  statement: text(STATEMENT_CHARS),
  body: text(BODY_CHARS).optional(),
  action: LinkSchema.optional(),
  image: MediaImageSchema,
});

export const CaseRowContentSchema = z.strictObject({
  heading: text(HEADING_CHARS).optional(),
  items: z
    .array(z.strictObject({ eyebrow: text(EYEBROW_CHARS).optional(), title: text(HEADING_CHARS), summary: text(BODY_CHARS), href: text(500), linkLabel: text(60).optional(), image: MediaImageSchema }))
    .min(1)
    .max(MAX_ITEMS),
});

export const IndexListContentSchema = z.strictObject({
  heading: text(HEADING_CHARS).optional(),
  items: z.array(z.strictObject({ title: text(HEADING_CHARS), meta: text(80).optional(), year: text(8).optional(), href: text(500).optional(), image: MediaImageSchema.optional() })).min(1).max(MAX_ITEMS * 2),
});

export const StatsBandContentSchema = z.strictObject({ heading: text(HEADING_CHARS).optional(), stats: z.array(StatSchema).min(1).max(MAX_STATS), sourceNote: text(160).optional() });

export const QuoteBandContentSchema = z.strictObject({
  heading: text(HEADING_CHARS).optional(),
  quotes: z.array(z.strictObject({ quote: text(BODY_CHARS), name: text(80), role: text(80).optional() })).min(1).max(MAX_QUOTES),
});
