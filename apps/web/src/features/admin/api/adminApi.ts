import {
  AdminTemplateSchema,
  ShowcaseItemSchema,
  UploadSignatureSchema,
  type ShowcaseItemInput,
  type SiteTemplateInput,
} from "@repo/contracts";
import { z } from "zod";
import { httpClient } from "@/shared/lib/httpClient";

const GalleryRowSchema = z.object({ id: z.string(), name: z.string(), publicUrl: z.string().nullable() });
const listOf = <T extends z.ZodType>(schema: T) => z.object({ items: z.array(schema) });
const CLOUDINARY_UPLOAD_BASE = "https://api.cloudinary.com/v1_1";

export const adminApi = {
  checkAccess: () => httpClient.get("/admin/me").then(() => true),
  listTemplates: () => httpClient.get("/admin/templates").then((body) => listOf(AdminTemplateSchema).parse(body).items),
  saveTemplate: (id: string | null, input: SiteTemplateInput) =>
    id ? httpClient.put(`/admin/templates/${id}`, input) : httpClient.post("/admin/templates", input),
  deleteTemplate: (id: string) => httpClient.delete(`/admin/templates/${id}`),
  listShowcase: () => httpClient.get("/admin/showcase").then((body) => listOf(ShowcaseItemSchema).parse(body).items),
  saveShowcase: (id: string | null, input: ShowcaseItemInput) =>
    id ? httpClient.put(`/admin/showcase/${id}`, input) : httpClient.post("/admin/showcase", input),
  deleteShowcase: (id: string) => httpClient.delete(`/admin/showcase/${id}`),
  listGallery: () => httpClient.get("/admin/gallery").then((body) => listOf(GalleryRowSchema).parse(body).items),
  removeFromGallery: (id: string) => httpClient.delete(`/admin/gallery/${id}`),
  signUpload: () => httpClient.post("/admin/uploads/sign").then(UploadSignatureSchema.parse),
  uploadVideo: async (file: File, signal?: AbortSignal): Promise<string> => {
    const signature = await adminApi.signUpload();
    const form = new FormData();
    form.set("file", file);
    form.set("api_key", signature.apiKey);
    form.set("timestamp", String(signature.timestamp));
    form.set("folder", signature.folder);
    form.set("signature", signature.signature);
    const response = await fetch(`${CLOUDINARY_UPLOAD_BASE}/${signature.cloudName}/video/upload`, { method: "POST", body: form, signal });
    const body: unknown = await response.json();
    const parsed = z.object({ secure_url: z.string().url() }).safeParse(body);
    if (!response.ok || !parsed.success) throw new Error("Cloudinary rejected the video upload");
    return parsed.data.secure_url;
  },
};
