import type { HydratedDocument } from "mongoose";
import type { ImageRecord } from "../models";
import type { ImageView } from "../types";

export function toImageView(doc: HydratedDocument<ImageRecord>): ImageView {
  return { id: String(doc._id), slot: doc.slot, url: doc.url, mimeType: doc.mimeType, bytes: doc.bytes, uploadedBy: doc.uploadedBy, createdAt: doc.createdAt.toISOString() };
}
