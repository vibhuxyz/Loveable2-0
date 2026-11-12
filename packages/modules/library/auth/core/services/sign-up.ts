import { connectDb, UserModel } from "../db";
import { HttpError } from "../http";
import { hooks } from "../../extend";
import { hashPassword } from "../security";
import { authConfig } from "../settings";
import type { AuthUser } from "../types";

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function signUp(input: { email: string; password: string }): Promise<AuthUser> {
  await connectDb();
  const passwordHash = await hashPassword(input.password);
  try {
    const created = await UserModel.create({ email: input.email, passwordHash, role: authConfig.defaultRole });
    const user = { id: String(created._id), email: created.email, role: created.role };
    await hooks.onUserSignedUp?.(user);
    return user;
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists");
    throw error;
  }
}
