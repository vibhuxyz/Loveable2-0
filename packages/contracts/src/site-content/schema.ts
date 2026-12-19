import z from "zod";

export const SITE_TEXT_MAX = 300;
export const SITE_SKILLS_MAX = 20000;
export const SITE_LIST_MAX = 12;
export const SITE_ITEM_MAX = 200;

const VideoUrl = z
  .string()
  .max(500)
  .url()
  .refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
  }, "Videos must be hosted on Cloudinary");

const TextList = z.array(z.string().trim().min(1).max(SITE_ITEM_MAX)).max(SITE_LIST_MAX);
const Slug = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(60);

export const SiteTemplateInput = z.object({
  slug: Slug,
  name: z.string().trim().min(1).max(SITE_TEXT_MAX),
  description: z.string().trim().min(1).max(SITE_TEXT_MAX),
  tags: TextList,
  features: TextList,
  videoUrl: VideoUrl.nullable(),
  skills: z.string().max(SITE_SKILLS_MAX),
  color: z.string().max(120),
  accent: z.string().max(60),
  sortOrder: z.number().int().min(0).max(1000),
  isPublished: z.boolean(),
});

export const ShowcaseItemInput = z.object({
  name: z.string().trim().min(1).max(SITE_TEXT_MAX),
  copy: z.string().trim().min(1).max(SITE_TEXT_MAX),
  kind: z.enum(["FULL RUN", "VIDEO", "LIVE"]),
  videoUrl: VideoUrl.nullable(),
  sortOrder: z.number().int().min(0).max(1000),
  isPublished: z.boolean(),
});

export const PublicTemplateSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  features: z.array(z.string()),
  videoUrl: z.string().nullable(),
  color: z.string(),
  accent: z.string(),
});

export const AdminTemplateSchema = PublicTemplateSchema.extend({
  skills: z.string(),
  sortOrder: z.number(),
  isPublished: z.boolean(),
});

export const ShowcaseItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  copy: z.string(),
  kind: z.string(),
  videoUrl: z.string().nullable(),
  sortOrder: z.number(),
  isPublished: z.boolean(),
});

export const UploadSignatureSchema = z.object({
  cloudName: z.string(),
  apiKey: z.string(),
  timestamp: z.number(),
  folder: z.string(),
  signature: z.string(),
});

export type SiteTemplateInput = z.infer<typeof SiteTemplateInput>;
export type ShowcaseItemInput = z.infer<typeof ShowcaseItemInput>;
export type PublicTemplate = z.infer<typeof PublicTemplateSchema>;
export type AdminTemplate = z.infer<typeof AdminTemplateSchema>;
export type ShowcaseItem = z.infer<typeof ShowcaseItemSchema>;
export type UploadSignature = z.infer<typeof UploadSignatureSchema>;
