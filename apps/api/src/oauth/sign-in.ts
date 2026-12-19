import { OAUTH_CLIENTS } from "./config";
import { issueLoginCode } from "./login-codes";
import { PROVIDER_DEFINITIONS } from "./providers";
import { resolveOAuthUser } from "./resolve-user";
import { makeState, verifyState } from "./state";
import { oauthFailure, type OAuthProviderId, type OAuthResult } from "./types";

interface Endpoint {
  readonly provider: OAuthProviderId;
  readonly redirectUri: string;
  readonly stateSecret: string;
}

export function authorizationUrl(endpoint: Endpoint, input: { nonce: string; now: number }): OAuthResult<string> {
  const client = OAUTH_CLIENTS.get(endpoint.provider);
  if (!client) return oauthFailure("PROVIDER_NOT_CONFIGURED", `${endpoint.provider} sign-in is not set up on this server.`);
  const definition = PROVIDER_DEFINITIONS[endpoint.provider];
  const url = new URL(definition.authorizeUrl);
  url.searchParams.set("client_id", client.clientId);
  url.searchParams.set("redirect_uri", endpoint.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", definition.scope);
  url.searchParams.set("state", makeState({ provider: endpoint.provider, nonce: input.nonce, now: input.now, secret: endpoint.stateSecret }));
  return { ok: true, value: url.toString() };
}

export async function completeSignIn(
  endpoint: Endpoint,
  input: { code: string; state: string; cookieNonce: string | undefined; now: Date },
): Promise<OAuthResult<string>> {
  const client = OAUTH_CLIENTS.get(endpoint.provider);
  if (!client) return oauthFailure("PROVIDER_NOT_CONFIGURED", `${endpoint.provider} sign-in is not set up on this server.`);
  const isValidState = verifyState({ state: input.state, provider: endpoint.provider, cookieNonce: input.cookieNonce, now: input.now.getTime(), secret: endpoint.stateSecret });
  if (!isValidState) return oauthFailure("INVALID_STATE", "Sign-in expired or was started in another browser. Try again.");

  const definition = PROVIDER_DEFINITIONS[endpoint.provider];
  const accessToken = await definition.exchangeCode(client, { code: input.code, redirectUri: endpoint.redirectUri });
  if (!accessToken.ok) return accessToken;
  const identity = await definition.fetchIdentity(accessToken.value);
  if (!identity.ok) return identity;
  const user = await resolveOAuthUser(endpoint.provider, identity.value);
  if (!user.ok) return user;
  return { ok: true, value: await issueLoginCode(user.value.userId, input.now) };
}
