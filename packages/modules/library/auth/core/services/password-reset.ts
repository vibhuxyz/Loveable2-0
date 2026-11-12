import { env } from "@/env";
import { RESET_TOKEN_TTL_MS } from "../constants";
import { PasswordResetModel, UserModel, connectDb } from "../db";
import { HttpError } from "../http";
import { log } from "../log";
import { hooks } from "../../extend";
import { hashPassword, hashToken, newToken } from "../security";
import { destroyUserSessions } from "./session";

const RESET_PATH = "/reset-password";

function buildResetUrl(token: string): string {
  return `${env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}${RESET_PATH}?token=${encodeURIComponent(token)}`;
}

async function deliverResetUrl(email: string, resetUrl: string): Promise<void> {
  if (hooks.onPasswordResetRequested) return hooks.onPasswordResetRequested({ email, resetUrl });
  if (process.env.NODE_ENV === "production") {
    log("warn", "password reset requested but no onPasswordResetRequested hook is defined in src/modules/auth/extend.ts");
    return;
  }
  log("info", "password reset link (development only)", { email, resetUrl });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await connectDb();
  const user = await UserModel.findOne({ email }).lean();
  if (!user) return;
  const token = newToken();
  await PasswordResetModel.create({ tokenHash: hashToken(token), userId: user._id, expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) });
  await deliverResetUrl(user.email, buildResetUrl(token));
}

export async function resetPassword(input: { token: string; password: string }): Promise<void> {
  await connectDb();
  const now = new Date();
  const reset = await PasswordResetModel.findOneAndUpdate(
    { tokenHash: hashToken(input.token), usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
  );
  if (!reset) throw new HttpError(400, "INVALID_RESET_TOKEN", "This reset link is invalid or has expired");
  await UserModel.updateOne({ _id: reset.userId }, { $set: { passwordHash: await hashPassword(input.password) } });
  await destroyUserSessions(String(reset.userId));
}
