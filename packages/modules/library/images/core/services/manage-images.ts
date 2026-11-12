import { isValidObjectId } from "mongoose";
import { HttpError } from "@/modules/auth/core";
import { connectDb } from "@/lib/mongoose";
import { MAX_IMAGES_LISTED } from "../constants";
import { ImageModel } from "../models";
import type { ImageView } from "../types";
import { toImageView } from "./image-view";

export async function listImages(slot: string | null): Promise<readonly ImageView[]> {
  await connectDb();
  const images = await ImageModel.find(slot ? { slot } : {}).sort({ createdAt: -1, _id: -1 }).limit(MAX_IMAGES_LISTED);
  return images.map(toImageView);
}

export async function deleteImage(id: string): Promise<void> {
  await connectDb();
  const removed = isValidObjectId(id) ? await ImageModel.findByIdAndDelete(id) : null;
  if (!removed) throw new HttpError(404, "IMAGE_NOT_FOUND", "This image does not exist");
}
