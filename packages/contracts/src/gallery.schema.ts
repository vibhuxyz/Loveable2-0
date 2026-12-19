import z from "zod";

export const GALLERY_MAX_ITEMS = 12;
export const GALLERY_URL_MAX_LENGTH = 300;

const GalleryUrl = z
  .string()
  .max(GALLERY_URL_MAX_LENGTH)
  .url()
  .refine((value) => new URL(value).protocol === "https:", "Gallery URL must use https");

export const UpdateProjectGalleryRequest = z
  .object({
    isPublic: z.boolean(),
    publicUrl: GalleryUrl.nullable().default(null),
  })
  .refine((value) => !value.isPublic || value.publicUrl !== null, {
    message: "A public app needs a live https URL",
    path: ["publicUrl"],
  });

export const GalleryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  publicUrl: GalleryUrl,
});

export const GalleryResponse = z.object({ items: z.array(GalleryItemSchema) });

export type UpdateProjectGalleryRequest = z.infer<typeof UpdateProjectGalleryRequest>;
export type GalleryItem = z.infer<typeof GalleryItemSchema>;
export type GalleryResponse = z.infer<typeof GalleryResponse>;
