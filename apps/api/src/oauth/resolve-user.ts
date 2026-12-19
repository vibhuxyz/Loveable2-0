import { isUniqueViolation, prisma } from "@repo/db";
import { createUserWithGrant } from "../accounts";
import { oauthFailure, type OAuthIdentity, type OAuthProviderId, type OAuthResult } from "./types";

const PROVIDER_ENUM = { google: "GOOGLE", github: "GITHUB" } as const satisfies Record<OAuthProviderId, string>;

async function linkedUserId(provider: OAuthProviderId, providerAccountId: string): Promise<string | null> {
  const account = await prisma.oAuthAccount.findUnique({
    where: { provider_providerAccountId: { provider: PROVIDER_ENUM[provider], providerAccountId } },
    select: { userId: true },
  });
  return account?.userId ?? null;
}

async function linkOrCreate(provider: OAuthProviderId, identity: OAuthIdentity, email: string): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email }, select: { id: true } });
    const userId = existing?.id ?? (await createUserWithGrant(tx, { email, hashedPassword: null })).id;
    await tx.oAuthAccount.create({
      data: { userId, provider: PROVIDER_ENUM[provider], providerAccountId: identity.providerAccountId },
    });
    return userId;
  });
}

export async function resolveOAuthUser(provider: OAuthProviderId, identity: OAuthIdentity): Promise<OAuthResult<{ userId: string; isNew: boolean }>> {
  const linked = await linkedUserId(provider, identity.providerAccountId);
  if (linked) return { ok: true, value: { userId: linked, isNew: false } };
  if (!identity.email || !identity.isEmailVerified) {
    return oauthFailure("EMAIL_NOT_VERIFIED", "Your account has no verified email. Verify your email with the provider, then try again.");
  }
  const email = identity.email.trim().toLowerCase();
  try {
    return { ok: true, value: { userId: await linkOrCreate(provider, identity, email), isNew: true } };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await linkedUserId(provider, identity.providerAccountId);
    if (raced) return { ok: true, value: { userId: raced, isNew: false } };
    throw error;
  }
}
