import { Schema, model, models, type Model } from "mongoose";

export interface ImageRecord {
  publicId: string;
  url: string;
  slot: string;
  mimeType: string;
  bytes: number;
  uploadedBy: string;
  createdAt: Date;
}

const imageSchema = new Schema<ImageRecord>(
  {
    publicId: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    slot: { type: String, required: true, index: true },
    mimeType: { type: String, required: true },
    bytes: { type: Number, required: true, validate: Number.isInteger },
    uploadedBy: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "image_assets" },
);
imageSchema.index({ createdAt: -1, _id: -1 });

export const ImageModel = (models.ImageAsset as Model<ImageRecord> | undefined) ?? model<ImageRecord>("ImageAsset", imageSchema);
