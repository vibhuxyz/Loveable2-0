import { Types } from "mongoose";
import { MS_PER_DAY } from "../constants";
import { SessionModel, UserModel, connectDb } from "../db";
import { authConfig } from "../settings";
import { hashToken, newToken } from "../security";
import type { AuthUser } from "../types";

export interface CreatedSession {
  readonly token: string;
  readonly maxAgeSeconds: number;
}

const SECONDS_PER_MS = 1 / 1000;

export async function createSession(userId: string): Promise<CreatedSession> {
  await connectDb();
  const token = newToken();
  const lifetimeMs = authConfig.sessionDays * MS_PER_DAY;
  await SessionModel.create({ tokenHash: hashToken(token), userId: new Types.ObjectId(userId), expiresAt: new Date(Date.now() + lifetimeMs) });
  return { token, maxAgeSeconds: Math.round(lifetimeMs * SECONDS_PER_MS) };
}

export async function findSessionUser(token: string): Promise<AuthUser | null> {
  await connectDb();
  const session = await SessionModel.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).lean();
  if (!session) return null;
  const user = await UserModel.findById(session.userId).lean();
  return user ? { id: String(user._id), email: user.email, role: user.role } : null;
}

export async function destroySession(token: string): Promise<void> {
  await connectDb();
  await SessionModel.deleteOne({ tokenHash: hashToken(token) });
}

export async function destroyUserSessions(userId: string): Promise<void> {
  await connectDb();
  await SessionModel.deleteMany({ userId: new Types.ObjectId(userId) });
}
