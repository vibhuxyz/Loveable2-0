import { z } from "zod";

const MAX_URL_CHARS = 500;
const MAX_FOCAL_PERCENT = 100;

export function text(max: number) {
  return z.string().min(1).max(max);
}

export const MediaImageSchema = z.strictObject({
  src: text(MAX_URL_CHARS).optional(),
  alt: z.string().max(200),
  focalPoint: z
    .strictObject({ x: z.number().min(0).max(MAX_FOCAL_PERCENT), y: z.number().min(0).max(MAX_FOCAL_PERCENT) })
    .optional(),
});

export const LinkSchema = z.strictObject({ label: text(60), href: text(MAX_URL_CHARS) });

export const ProductSchema = z.strictObject({
  id: text(60),
  href: text(MAX_URL_CHARS),
  name: text(120),
  brand: text(60).optional(),
  image: MediaImageSchema,
  price: text(40),
  compareAtPrice: text(40).optional(),
  discountLabel: text(40).optional(),
  badge: text(40).optional(),
  rating: text(10).optional(),
  ratingCount: text(20).optional(),
});

export const EYEBROW_CHARS = 60;
export const HEADING_CHARS = 120;
export const BODY_CHARS = 600;
export const STATEMENT_CHARS = 400;
export const MAX_PRODUCTS = 24;
export const MAX_ITEMS = 12;
