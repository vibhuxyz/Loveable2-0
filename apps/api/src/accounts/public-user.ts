import { creditsAsNumber, type User } from "@repo/db";

type PublicSource = Pick<User, "id" | "email" | "plan"> & { credits: bigint | number };

export function publicUser(user: PublicSource) {
  return { id: user.id, email: user.email, credits: creditsAsNumber(user.credits), plan: user.plan };
}
