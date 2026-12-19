import { z } from "zod";
import { providerFetch } from "./http";
import { oauthFailure, type OAuthProviderDefinition } from "../types";

const TokenSchema = z.object({ access_token: z.string() });
const UserInfoSchema = z.object({ sub: z.string(), email: z.string().optional(), email_verified: z.boolean().optional() });

export const googleProvider: OAuthProviderDefinition = {
  authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  scope: "openid email profile",

  async exchangeCode(client, input) {
    const response = await providerFetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: input.code,
        client_id: client.clientId,
        client_secret: client.clientSecret,
        redirect_uri: input.redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const parsed = TokenSchema.safeParse(response.ok ? await response.json() : null);
    if (!parsed.success) return oauthFailure("TOKEN_EXCHANGE_FAILED", `Google sign-in failed (${response.status}). Try again.`);
    return { ok: true, value: parsed.data.access_token };
  },

  async fetchIdentity(accessToken) {
    const response = await providerFetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const parsed = UserInfoSchema.safeParse(response.ok ? await response.json() : null);
    if (!parsed.success) return oauthFailure("PROFILE_FAILED", "Could not read your Google profile. Try again.");
    return {
      ok: true,
      value: { providerAccountId: parsed.data.sub, email: parsed.data.email ?? null, isEmailVerified: parsed.data.email_verified === true },
    };
  },
};
