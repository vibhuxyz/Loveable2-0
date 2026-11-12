import { connectDb, UserModel } from "../db";
import { hashPassword } from "../security";
import type { AuthUser } from "../types";

export async function ensureUser(input: { email: string; password: string; role: string }): Promise<AuthUser> {
  await connectDb();
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.findOneAndUpdate(
    { email },
    { $set: { role: input.role }, $setOnInsert: { passwordHash } },
    { upsert: true, returnDocument: "after" },
  );
  return { id: String(user._id), email: user.email, role: user.role };
}
