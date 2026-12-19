import {
  ProjectDomainListSchema,
  ProjectDomainSchema,
  ProjectHostingSchema,
  type ProjectDomain,
  type ProjectHosting,
} from "@repo/contracts";
import { httpClient } from "@/shared/lib/httpClient";

function domainPath(projectId: string, hostname: string): string {
  return `/v1/projects/${projectId}/domains/${encodeURIComponent(hostname)}`;
}

export const hostingApi = {
  getHosting: (projectId: string, signal?: AbortSignal): Promise<ProjectHosting> =>
    httpClient.get(`/v1/projects/${projectId}/hosting`, signal).then(ProjectHostingSchema.parse),
  listDomains: (projectId: string, signal?: AbortSignal): Promise<ProjectDomain[]> =>
    httpClient.get(`/v1/projects/${projectId}/domains`, signal).then((body) => ProjectDomainListSchema.parse(body).items),
  addDomain: (projectId: string, hostname: string): Promise<ProjectDomain> =>
    httpClient.post(`/v1/projects/${projectId}/domains`, { hostname }).then(ProjectDomainSchema.parse),
  refreshDomain: (projectId: string, hostname: string): Promise<ProjectDomain> =>
    httpClient.post(`${domainPath(projectId, hostname)}/refresh`).then(ProjectDomainSchema.parse),
  removeDomain: (projectId: string, hostname: string): Promise<void> =>
    httpClient.delete(domainPath(projectId, hostname)),
};
