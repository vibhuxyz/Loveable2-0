import type { OAuthProviderDefinition, OAuthProviderId } from "../types";
import { githubProvider } from "./github";
import { googleProvider } from "./google";

export const PROVIDER_DEFINITIONS = {
  google: googleProvider,
  github: githubProvider,
} as const satisfies Record<OAuthProviderId, OAuthProviderDefinition>;
