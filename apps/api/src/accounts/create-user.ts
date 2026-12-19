import { usdToCredits } from "@repo/contracts";
import { applyGrant, prisma, type Prisma } from "@repo/db";

export const INITIAL_USER_CREDITS = usdToCredits(10);

export async function createUserWithGrant(
  tx: Prisma.TransactionClient,
  input: { email: string; hashedPassword: string | null },
) {
  const created = await tx.user.create({ data: { email: input.email, hashPassword: input.hashedPassword, credits: 0 } });
  const credits = await applyGrant(tx, {
    userId: created.id,
    kind: "signup_grant",
    credits: INITIAL_USER_CREDITS,
    idempotencyKey: `signup:${created.id}`,
  });
  return { ...created, credits };
}

export function createUser(input: { email: string; hashedPassword: string | null }) {
  return prisma.$transaction((tx) => createUserWithGrant(tx, input));
}
