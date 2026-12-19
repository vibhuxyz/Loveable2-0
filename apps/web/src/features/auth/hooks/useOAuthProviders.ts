import { useQuery } from "@tanstack/react-query";
import { authApi } from "../api/authApi";
import { authKeys } from "../api/keys";

const PROVIDERS_STALE_MS = 10 * 60 * 1000;

export function useOAuthProviders() {
  return useQuery({
    queryKey: authKeys.oauthProviders(),
    queryFn: authApi.oauthProviders,
    staleTime: PROVIDERS_STALE_MS,
    select: (data) => new Set(data.providers),
  });
}
