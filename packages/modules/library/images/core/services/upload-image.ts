import { createHash } from "node:crypto";
import { z } from "zod";
import { HttpError, callGateway, type AuthUser } from "@/modules/auth/core";
import { connectDb } from "@/lib/mongoose";
import { hooks } from "../../extend";
import { matchesImageType } from "../image-type";
import { ImageModel } from "../models";
import type { ImageType } from "../schema";
import { imagesConfig, slotOrBadRequest } from "../settings";
import type { ImageView } from "../types";
import { toImageView } from "./image-view";

const UploadedSchema = z.object({
  status: z.literal("uploaded"),
  publicId: z.string().min(1),
  secureUrl: z.string().startsWith("https://"),
  bytes: z.number().int().min(1),
});

export interface UploadInput {
  readonly slot: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
}

function isAllowedType(value: string): value is ImageType {
  return (imagesConfig.upload.allowedTypes as readonly string[]).includes(value);
}

export async function uploadImage(user: AuthUser, input: UploadInput): Promise<ImageView> {
  slotOrBadRequest(input.slot);
  if (!isAllowedType(input.mimeType)) {
    throw new HttpError(415, "UNSUPPORTED_IMAGE_TYPE", `Use one of: ${imagesConfig.upload.allowedTypes.join(", ")}`, { allowedTypes: imagesConfig.upload.allowedTypes });
  }
  if (input.bytes.byteLength === 0) throw new HttpError(422, "EMPTY_FILE", "The file is empty");
  if (input.bytes.byteLength > imagesConfig.upload.maxBytes) {
    throw new HttpError(413, "FILE_TOO_LARGE", `The image is larger than the ${imagesConfig.upload.maxBytes} byte limit`, { maxBytes: imagesConfig.upload.maxBytes });
  }
  if (!matchesImageType(input.bytes, input.mimeType)) throw new HttpError(422, "CONTENT_TYPE_MISMATCH", "The file content does not match its declared type");
  const idempotencyKey = createHash("sha256").update(user.id).update(input.slot).update(input.bytes).digest("hex");
  const uploaded = await callGateway(
    "cloudinary/upload",
    { mimeType: input.mimeType, dataBase64: Buffer.from(input.bytes).toString("base64") },
    UploadedSchema,
    idempotencyKey,
  );
  await connectDb();
  const saved = await ImageModel.findOneAndUpdate(
    { publicId: uploaded.publicId },
    { $setOnInsert: { url: uploaded.secureUrl, slot: input.slot, mimeType: input.mimeType, bytes: uploaded.bytes, uploadedBy: user.id } },
    { upsert: true, returnDocument: "after" },
  );
  const view = toImageView(saved);
  await hooks.onImageUploaded?.(view);
  return view;
}
