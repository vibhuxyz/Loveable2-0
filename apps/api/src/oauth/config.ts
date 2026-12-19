import { z } from "zod";
import { OAUTH_PROVIDERS, type OAuthClient, type OAuthProviderId } from "./types";

const ENV_NAMES = {
  google: { id: "GOOGLE_OAUTH_CLIENT_ID", secret: "GOOGLE_OAUTH_CLIENT_SECRET" },
  github: { id: "GITHUB_OAUTH_CLIENT_ID", secret: "GITHUB_OAUTH_CLIENT_SECRET" },
} as const satisfies Record<OAuthProviderId, { id: string; secret: string }>;

const OptionalValue = z.string().min(1).optional();

function parseClient(env: Record<string, string | undefined>, provider: OAuthProviderId): OAuthClient | null {
  const names = ENV_NAMES[provider];
  const clientId = OptionalValue.parse(env[names.id] || undefined);
  const clientSecret = OptionalValue.parse(env[names.secret] || undefined);
  if (Boolean(clientId) !== Boolean(clientSecret)) throw new Error(`Set both ${names.id} and ${names.secret}, or neither`);
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function parseOAuthClients(env: Record<string, string | undefined>): ReadonlyMap<OAuthProviderId, OAuthClient> {
  return new Map(
    OAUTH_PROVIDERS.flatMap((provider) => {
      const client = parseClient(env, provider);
      return client ? [[provider, client] as const] : [];
    }),
  );
}

export const OAUTH_CLIENTS = parseOAuthClients(process.env);

export function enabledProviders(): OAuthProviderId[] {
  return OAUTH_PROVIDERS.filter((provider) => OAUTH_CLIENTS.has(provider));
}
