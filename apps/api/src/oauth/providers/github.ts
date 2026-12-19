import { z } from "zod";
import { providerFetch } from "./http";
import { oauthFailure, type OAuthProviderDefinition } from "../types";

const API_HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "oauth-login" } as const;

const TokenSchema = z.object({ access_token: z.string() });
const UserSchema = z.object({ id: z.number() });
const EmailsSchema = z.array(z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() }));

async function primaryEmail(accessToken: string): Promise<{ email: string; isVerified: boolean } | null> {
  const response = await providerFetch("https://api.github.com/user/emails", {
    headers: { ...API_HEADERS, Authorization: `Bearer ${accessToken}` },
  });
  const parsed = EmailsSchema.safeParse(response.ok ? await response.json() : null);
  if (!parsed.success) return null;
  const primary = parsed.data.find((entry) => entry.primary);
  return primary ? { email: primary.email, isVerified: primary.verified } : null;
}

export const githubProvider: OAuthProviderDefinition = {
  authorizeUrl: "https://github.com/login/oauth/authorize",
  scope: "read:user user:email",

  async exchangeCode(client, input) {
    const response = await providerFetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: input.code,
        client_id: client.clientId,
        client_secret: client.clientSecret,
        redirect_uri: input.redirectUri,
      }),
    });
    const parsed = TokenSchema.safeParse(response.ok ? await response.json() : null);
    if (!parsed.success) return oauthFailure("TOKEN_EXCHANGE_FAILED", `GitHub sign-in failed (${response.status}). Try again.`);
    return { ok: true, value: parsed.data.access_token };
  },

  async fetchIdentity(accessToken) {
    const [userResponse, email] = await Promise.all([
      providerFetch("https://api.github.com/user", { headers: { ...API_HEADERS, Authorization: `Bearer ${accessToken}` } }),
      primaryEmail(accessToken),
    ]);
    const user = UserSchema.safeParse(userResponse.ok ? await userResponse.json() : null);
    if (!user.success) return oauthFailure("PROFILE_FAILED", "Could not read your GitHub profile. Try again.");
    return {
      ok: true,
      value: { providerAccountId: String(user.data.id), email: email?.email ?? null, isEmailVerified: email?.isVerified ?? false },
    };
  },
};
