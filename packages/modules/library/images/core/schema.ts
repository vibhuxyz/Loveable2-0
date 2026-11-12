import { z } from "zod";

export const IMAGE_PROVIDERS = ["cloudinary"] as const;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_FORMATS = ["avif", "webp"] as const;
export const ASPECT_RATIOS = ["1:1", "4:3", "3:2", "16:9", "21:9", "3:4", "2:3"] as const;

const SLOT_NAME_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;
const ENTRY_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const SIZES_PATTERN = /^[A-Za-z0-9 ,()%.:\-/*+]+$/;
const PLATFORM_MAX_BYTES = 10 * 1024 * 1024;
const MIN_WIDTH = 16;
const MAX_WIDTH = 3840;
const MAX_WIDTHS = 8;
const MAX_SLOTS = 20;

export const SlotSchema = z.strictObject({
  aspectRatio: z.enum(ASPECT_RATIOS),
  widths: z
    .array(z.number().int().min(MIN_WIDTH).max(MAX_WIDTH))
    .min(1)
    .max(MAX_WIDTHS)
    .refine((widths) => widths.every((width, index) => index === 0 || width > (widths[index - 1] ?? 0)), { message: "Widths must be in increasing order without repeats" }),
  sizes: z.string().min(1).max(160).regex(SIZES_PATTERN),
  format: z.enum(IMAGE_FORMATS),
});

const AccessEntriesSchema = z.array(z.string().regex(ENTRY_PATTERN)).min(1).max(20);

export const ImagesConfigSchema = z.strictObject({
  provider: z.enum(IMAGE_PROVIDERS),
  upload: z.strictObject({
    maxBytes: z.number().int().min(1024).max(PLATFORM_MAX_BYTES),
    allowedTypes: z.array(z.enum(IMAGE_TYPES)).min(1).max(IMAGE_TYPES.length),
  }),
  access: z.strictObject({ upload: AccessEntriesSchema, delete: AccessEntriesSchema }),
  slots: z.record(z.string().regex(SLOT_NAME_PATTERN), SlotSchema).refine((slots) => Object.keys(slots).length >= 1 && Object.keys(slots).length <= MAX_SLOTS, { message: `Between 1 and ${MAX_SLOTS} slots` }),
});

export type SlotConfig = z.infer<typeof SlotSchema>;
export type ImagesConfig = z.infer<typeof ImagesConfigSchema>;
export type ImageType = (typeof IMAGE_TYPES)[number];
