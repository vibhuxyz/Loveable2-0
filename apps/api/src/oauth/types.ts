export const OAUTH_PROVIDERS = ["google", "github"] as const;
export type OAuthProviderId = (typeof OAUTH_PROVIDERS)[number];

export interface OAuthClient {
  readonly clientId: string;
  readonly clientSecret: string;
}

export interface OAuthIdentity {
  readonly providerAccountId: string;
  readonly email: string | null;
  readonly isEmailVerified: boolean;
}

export type OAuthResult<T> = { ok: true; value: T } | { ok: false; code: OAuthFailureCode; message: string };

export type OAuthFailureCode =
  | "PROVIDER_NOT_CONFIGURED"
  | "INVALID_STATE"
  | "PROVIDER_DENIED"
  | "TOKEN_EXCHANGE_FAILED"
  | "PROFILE_FAILED"
  | "EMAIL_NOT_VERIFIED";

export interface OAuthProviderDefinition {
  readonly authorizeUrl: string;
  readonly scope: string;
  exchangeCode(client: OAuthClient, input: { code: string; redirectUri: string }): Promise<OAuthResult<string>>;
  fetchIdentity(accessToken: string): Promise<OAuthResult<OAuthIdentity>>;
}

export function oauthFailure(code: OAuthFailureCode, message: string): { ok: false; code: OAuthFailureCode; message: string } {
  return { ok: false, code, message };
}
