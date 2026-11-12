import { Schema, model, models, type Model, type Types } from "mongoose";

export interface SessionRecord {
  tokenHash: string;
  userId: Types.ObjectId;
  expiresAt: Date;
  createdAt: Date;
}

const sessionSchema = new Schema<SessionRecord>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const SessionModel = (models.Session as Model<SessionRecord> | undefined) ?? model<SessionRecord>("Session", sessionSchema);
