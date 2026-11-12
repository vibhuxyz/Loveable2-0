import { Schema, model, models, type Model, type Types } from "mongoose";

export interface PasswordResetRecord {
  tokenHash: string;
  userId: Types.ObjectId;
  expiresAt: Date;
  usedAt: Date | null;
}

const passwordResetSchema = new Schema<PasswordResetRecord>({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  usedAt: { type: Date, default: null },
});

export const PasswordResetModel =
  (models.PasswordReset as Model<PasswordResetRecord> | undefined) ?? model<PasswordResetRecord>("PasswordReset", passwordResetSchema);
