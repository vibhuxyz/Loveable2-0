import { signToken } from "@repo/auth";
import { prisma } from "@repo/db";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { publicUser } from "../accounts";
import { PUBLIC_API_URL, WEB_APP_URL, requireEnv } from "../env";
import { log } from "../log";
import {
  OAUTH_PROVIDERS,
  STATE_TTL_MS,
  authorizationUrl,
  completeSignIn,
  enabledProviders,
  newNonce,
  redeemLoginCode,
  type OAuthProviderId,
} from "../oauth";

export const oauthRouter = Router();

const NONCE_COOKIE = "oauth_nonce";
const COOKIE_PATH = "/auth/oauth";
const NONCE_COOKIE_PATTERN = new RegExp(`(?:^|;\\s*)${NONCE_COOKIE}=([A-Za-z0-9_-]{16,64})(?:;|$)`);
const MAX_PROVIDER_PARAM_CHARS = 2_048;

const ProviderSchema = z.enum(OAUTH_PROVIDERS);
const CallbackQuerySchema = z.object({
  code: z.string().min(1).max(MAX_PROVIDER_PARAM_CHARS).optional(),
  state: z.string().min(1).max(MAX_PROVIDER_PARAM_CHARS).optional(),
  error: z.string().max(MAX_PROVIDER_PARAM_CHARS).optional(),
});
const ExchangeBodySchema = z.object({ code: z.string().min(1).max(MAX_PROVIDER_PARAM_CHARS) });

function endpointFor(provider: OAuthProviderId) {
  return {
    provider,
    redirectUri: `${PUBLIC_API_URL}/auth/oauth/${provider}/callback`,
    stateSecret: requireEnv("SECRETS_ENCRYPTION_KEY"),
  };
}

function nonceCookie(value: string, maxAgeSeconds: number): string {
  const secure = PUBLIC_API_URL.startsWith("https://") ? "; Secure" : "";
  return `${NONCE_COOKIE}=${value}; Path=${COOKIE_PATH}; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax${secure}`;
}

function backToApp(res: Response, fragment: Record<string, string>): void {
  res.setHeader("Set-Cookie", nonceCookie("", 0));
  res.redirect(`${WEB_APP_URL}/#${new URLSearchParams(fragment).toString()}`);
}

oauthRouter.get("/auth/oauth/providers", (_req, res) => {
  res.json({ providers: enabledProviders() });
});

oauthRouter.get("/auth/oauth/:provider/start", (req, res) => {
  const provider = ProviderSchema.safeParse(req.params.provider);
  if (!provider.success) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Unknown sign-in provider." } });
  const nonce = newNonce();
  const url = authorizationUrl(endpointFor(provider.data), { nonce, now: Date.now() });
  if (!url.ok) return backToApp(res, { oauth_error: url.code });
  res.setHeader("Set-Cookie", nonceCookie(nonce, STATE_TTL_MS / 1000));
  res.redirect(url.value);
});

function cookieNonce(req: Request): string | undefined {
  return NONCE_COOKIE_PATTERN.exec(req.headers.cookie ?? "")?.[1];
}

oauthRouter.get("/auth/oauth/:provider/callback", async (req, res) => {
  const provider = ProviderSchema.safeParse(req.params.provider);
  const query = CallbackQuerySchema.safeParse(req.query);
  if (!provider.success || !query.success) return backToApp(res, { oauth_error: "INVALID_STATE" });
  if (query.data.error || !query.data.code || !query.data.state) return backToApp(res, { oauth_error: "PROVIDER_DENIED" });

  const result = await completeSignIn(endpointFor(provider.data), {
    code: query.data.code,
    state: query.data.state,
    cookieNonce: cookieNonce(req),
    now: new Date(),
  });
  if (!result.ok) {
    log.warn("oauth sign-in failed", { provider: provider.data, code: result.code });
    return backToApp(res, { oauth_error: result.code });
  }
  backToApp(res, { oauth_code: result.value });
});

oauthRouter.post("/auth/oauth/exchange", async (req, res) => {
  const body = ExchangeBodySchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: "INVALID_BODY", message: "Send { code } from the sign-in redirect." } });
  const userId = await redeemLoginCode(body.data.code, new Date());
  const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;
  if (!user) return res.status(401).json({ error: { code: "CODE_EXPIRED", message: "Sign-in link expired. Try again." } });
  res.json({ token: signToken(user.id), user: publicUser(user) });
});
