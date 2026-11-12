import { connectDb, UserModel } from "../db";
import { HttpError } from "../http";
import { verifyAgainstPlaceholder, verifyPassword } from "../security";
import type { AuthUser } from "../types";

export async function signIn(input: { email: string; password: string }): Promise<AuthUser> {
  await connectDb();
  const user = await UserModel.findOne({ email: input.email }).lean();
  const isValid = user ? await verifyPassword(input.password, user.passwordHash) : await verifyAgainstPlaceholder(input.password);
  if (!user || !isValid) throw new HttpError(401, "INVALID_CREDENTIALS", "The email or password is incorrect");
  return { id: String(user._id), email: user.email, role: user.role };
}
