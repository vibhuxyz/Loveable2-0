import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { OAUTH_PROVIDERS, type OAuthProviderId } from "./types";

export const STATE_TTL_MS = 10 * 60 * 1000;
const NONCE_BYTES = 16;
const STATE_PATTERN = /^(google|github)\.(\d{1,15})\.([A-Za-z0-9_-]{16,64})\.([a-f0-9]{64})$/;

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(`oauth-login-state:${payload}`).digest("hex");
}

export function newNonce(): string {
  return randomBytes(NONCE_BYTES).toString("base64url");
}

export function makeState(input: { provider: OAuthProviderId; nonce: string; now: number; secret: string }): string {
  const payload = `${input.provider}.${input.now}.${input.nonce}`;
  return `${payload}.${sign(payload, input.secret)}`;
}

function isSameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyState(input: {
  state: string;
  provider: OAuthProviderId;
  cookieNonce: string | undefined;
  now: number;
  secret: string;
}): boolean {
  const match = STATE_PATTERN.exec(input.state);
  const [, provider, issuedAt, nonce, signature] = match ?? [];
  if (!provider || !issuedAt || !nonce || !signature || !input.cookieNonce) return false;
  if (!OAUTH_PROVIDERS.includes(provider as OAuthProviderId) || provider !== input.provider) return false;
  if (!isSameText(signature, sign(`${provider}.${issuedAt}.${nonce}`, input.secret))) return false;
  if (!isSameText(nonce, input.cookieNonce)) return false;
  const age = input.now - Number(issuedAt);
  return age >= 0 && age <= STATE_TTL_MS;
}
