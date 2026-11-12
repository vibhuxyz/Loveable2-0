import { Schema, model, models, type Model } from "mongoose";

export interface RateLimitRecord {
  key: string;
  count: number;
  expiresAt: Date;
}

const rateLimitSchema = new Schema<RateLimitRecord>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const RateLimitModel =
  (models.RateLimit as Model<RateLimitRecord> | undefined) ?? model<RateLimitRecord>("RateLimit", rateLimitSchema);
