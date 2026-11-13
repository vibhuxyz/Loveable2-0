import { z } from "zod";
import { BODY_CHARS, EYEBROW_CHARS, HEADING_CHARS, LinkSchema, MAX_PRODUCTS, MediaImageSchema, ProductSchema, text } from "./shared";

const MAX_TILES = 8;

export const PromoBarContentSchema = z.strictObject({ message: text(160), href: text(500).optional() });

export const ProductGridContentSchema = z.strictObject({
  heading: text(HEADING_CHARS),
  countLabel: text(60).optional(),
  products: z.array(ProductSchema).max(MAX_PRODUCTS),
  emptyMessage: text(160).optional(),
});

export const ProductRailContentSchema = z.strictObject({
  heading: text(HEADING_CHARS),
  products: z.array(ProductSchema).min(1).max(MAX_PRODUCTS),
  viewAll: LinkSchema.optional(),
});

export const CampaignBannerContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  title: text(HEADING_CHARS),
  image: MediaImageSchema,
  action: LinkSchema,
  align: z.enum(["start", "end"]).optional(),
});

export const FeaturedCollectionContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  heading: text(HEADING_CHARS),
  intro: text(BODY_CHARS).optional(),
  image: MediaImageSchema,
  link: LinkSchema,
  products: z.array(ProductSchema).min(1).max(MAX_PRODUCTS),
});

export const MosaicContentSchema = z.strictObject({
  heading: text(HEADING_CHARS).optional(),
  tiles: z
    .array(z.strictObject({ title: text(HEADING_CHARS), subtitle: text(160).optional(), href: text(500), linkLabel: text(60).optional(), image: MediaImageSchema }))
    .min(1)
    .max(MAX_TILES),
});

export const SplitPromoContentSchema = z.strictObject({
  eyebrow: text(EYEBROW_CHARS).optional(),
  title: text(HEADING_CHARS),
  body: text(BODY_CHARS).optional(),
  action: LinkSchema,
  image: MediaImageSchema,
  imageSide: z.enum(["left", "right"]).optional(),
  tone: z.enum(["inverse", "accent", "muted"]).optional(),
});

