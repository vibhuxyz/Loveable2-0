import { queryOptions, useQuery } from "@tanstack/react-query";
import { hostingApi } from "../api/hostingApi";
import { hostingKeys } from "../api/keys";
import { useVercelStatus } from "./useDeployment";

const HOSTING_STALE_MS = 60_000;

function hostingQuery(projectId: string) {
  return queryOptions({
    queryKey: hostingKeys.project(projectId),
    queryFn: ({ signal }) => hostingApi.getHosting(projectId, signal),
    staleTime: HOSTING_STALE_MS,
  });
}

export function useProjectHosting(projectId: string) {
  return useQuery(hostingQuery(projectId));
}

export type DeployAccess = "loading" | "needs-connect" | "ready";

export function useDeployAccess(projectId: string): DeployAccess {
  const { data: mode } = useQuery({ ...hostingQuery(projectId), select: (hosting) => hosting.mode });
  const vercelStatus = useVercelStatus({ isEnabled: mode === "BYO" });
  if (mode === undefined) return "loading";
  if (mode === "PLATFORM") return "ready";
  if (vercelStatus.data === undefined) return "loading";
  return vercelStatus.data.connected ? "ready" : "needs-connect";
}
