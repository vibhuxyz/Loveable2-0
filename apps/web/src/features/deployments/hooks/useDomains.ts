import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectDomain } from "@repo/contracts";
import { hostingApi } from "../api/hostingApi";
import { hostingKeys } from "../api/keys";

const DOMAINS_STALE_MS = 30_000;
const PENDING_RECHECK_MS = 30_000;

function hasPendingDomain(domains: readonly ProjectDomain[] | undefined): boolean {
  return (domains ?? []).some((domain) => domain.status !== "ACTIVE");
}

export function useProjectDomains(projectId: string, options: { isEnabled: boolean }) {
  return useQuery({
    queryKey: hostingKeys.domains(projectId),
    queryFn: ({ signal }) => hostingApi.listDomains(projectId, signal),
    staleTime: DOMAINS_STALE_MS,
    enabled: options.isEnabled,
    refetchInterval: (query) => (hasPendingDomain(query.state.data) ? PENDING_RECHECK_MS : false),
  });
}

function useDomainsUpdater(projectId: string) {
  const queryClient = useQueryClient();
  return (update: (domains: ProjectDomain[]) => ProjectDomain[]) =>
    queryClient.setQueryData<ProjectDomain[]>(hostingKeys.domains(projectId), (current) => update(current ?? []));
}

export function useAddDomain(projectId: string) {
  const updateDomains = useDomainsUpdater(projectId);
  return useMutation({
    mutationFn: (hostname: string) => hostingApi.addDomain(projectId, hostname),
    onSuccess: (added) => updateDomains((domains) => [...domains, added]),
  });
}

export function useRefreshDomain(projectId: string) {
  const updateDomains = useDomainsUpdater(projectId);
  return useMutation({
    mutationFn: (hostname: string) => hostingApi.refreshDomain(projectId, hostname),
    onSuccess: (fresh) => updateDomains((domains) => domains.map((d) => (d.hostname === fresh.hostname ? fresh : d))),
  });
}

export function useRemoveDomain(projectId: string) {
  const updateDomains = useDomainsUpdater(projectId);
  return useMutation({
    mutationFn: (hostname: string) => hostingApi.removeDomain(projectId, hostname),
    onSuccess: (_result, hostname) => updateDomains((domains) => domains.filter((d) => d.hostname !== hostname)),
  });
}
