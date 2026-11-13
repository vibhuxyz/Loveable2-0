import { useQuery } from "@tanstack/react-query";
import { opsApi } from "../api";

export const opsOverviewQueryKey = ["ops-overview"] as const;
const AUTO_REFRESH_MS = 5_000;
const STALE_TIME_MS = 2_000;

export function useOpsOverview(isAutoRefresh: boolean) {
  return useQuery({
    queryKey: opsOverviewQueryKey,
    queryFn: ({ signal }) => opsApi.getOverview(signal),
    staleTime: STALE_TIME_MS,
    refetchInterval: isAutoRefresh ? AUTO_REFRESH_MS : false,
  });
}
