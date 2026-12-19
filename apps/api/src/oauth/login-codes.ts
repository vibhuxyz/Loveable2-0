import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@repo/db";

const CODE_BYTES = 32;
export const LOGIN_CODE_TTL_MS = 60_000;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function issueLoginCode(userId: string, now: Date): Promise<string> {
  const code = randomBytes(CODE_BYTES).toString("base64url");
  await prisma.oAuthLoginCode.create({
    data: { codeSha256: sha256(code), userId, expiresAt: new Date(now.getTime() + LOGIN_CODE_TTL_MS) },
  });
  return code;
}

export async function redeemLoginCode(code: string, now: Date): Promise<string | null> {
  const codeSha256 = sha256(code);
  return prisma.$transaction(async (tx) => {
    const row = await tx.oAuthLoginCode.findUnique({ where: { codeSha256 }, select: { userId: true, expiresAt: true } });
    if (!row) return null;
    await tx.oAuthLoginCode.delete({ where: { codeSha256 } });
    await tx.oAuthLoginCode.deleteMany({ where: { expiresAt: { lt: now } } });
    return row.expiresAt > now ? row.userId : null;
  });
}
