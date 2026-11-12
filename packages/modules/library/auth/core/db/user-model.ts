import { Schema, model, models, type Model } from "mongoose";

export interface UserRecord {
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserRecord>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, required: true },
  },
  { timestamps: true },
);

export const UserModel = (models.User as Model<UserRecord> | undefined) ?? model<UserRecord>("User", userSchema);
