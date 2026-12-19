import { MAX_HOSTNAME_CHARS, hostingLimitsFor, normalizeHostname } from "@repo/contracts";
import { isUniqueViolation } from "@repo/db";
import { addProjectDomain, getProjectDomain, removeProjectDomain, verifyProjectDomain } from "../../vercel";
import { loadDomainProject } from "./domain-project";
import { countDomains, createDomain, deleteDomain, findDomainOwner, listDomains, updateDomain } from "./domains-repo";
import { readDomainState } from "./read-domain-state";
import { domainFailure, type DomainResult, type DomainView } from "./types";

const VERCEL_CONFLICT = 409;
const VERCEL_BAD_REQUEST = 400;

interface DomainRequest {
  readonly projectId: string;
  readonly userId: string;
}

export async function listProjectDomains(request: DomainRequest): Promise<DomainResult<DomainView[]>> {
  const project = await loadDomainProject(request.projectId, request.userId);
  if (!project.ok) return project;
  return { ok: true, value: await listDomains(project.value.id) };
}

async function checkCanAdd(projectId: string, hostname: string, limit: number): Promise<DomainResult<null>> {
  const [count, owner] = await Promise.all([countDomains(projectId), findDomainOwner(hostname)]);
  if (owner) return domainFailure(409, owner.projectId === projectId ? "DOMAIN_EXISTS" : "DOMAIN_TAKEN", `${hostname} is already connected to a site.`);
  if (count >= limit) {
    const message = limit === 0 ? "Your plan does not include custom domains. Upgrade to add one." : `This site already has ${limit} custom domains, the most your plan allows.`;
    return domainFailure(422, "DOMAIN_LIMIT_REACHED", message);
  }
  return { ok: true, value: null };
}

export async function addDomain(request: DomainRequest & { hostname: string; now: Date }): Promise<DomainResult<DomainView>> {
  const normalized = normalizeHostname(request.hostname);
  if (!normalized.ok) return domainFailure(400, "INVALID_HOSTNAME", normalized.message);
  const project = await loadDomainProject(request.projectId, request.userId);
  if (!project.ok) return project;
  const { hostname } = normalized;
  const allowed = await checkCanAdd(project.value.id, hostname, hostingLimitsFor(project.value.plan).customDomainsPerSite);
  if (!allowed.ok) return allowed;

  const added = await addProjectDomain(project.value.credentials, { vercelProjectId: project.value.vercelProjectId, hostname });
  if (!added.ok) {
    if (added.status === VERCEL_CONFLICT) return domainFailure(409, "DOMAIN_IN_USE", added.message);
    return domainFailure(added.status === VERCEL_BAD_REQUEST ? 422 : 502, "VERCEL_DOMAIN_FAILED", added.message);
  }
  const state = await readDomainState({ project: project.value, domain: added.value, verifyError: null, now: request.now });
  try {
    return { ok: true, value: await createDomain(project.value.id, hostname, state) };
  } catch (error) {
    if (isUniqueViolation(error)) return domainFailure(409, "DOMAIN_TAKEN", `${hostname} is already connected to a site.`);
    throw error;
  }
}

function notConnected(hostname: string) {
  return domainFailure(404, "DOMAIN_NOT_FOUND", `${hostname.slice(0, MAX_HOSTNAME_CHARS)} is not connected to this site.`);
}

export async function refreshDomain(request: DomainRequest & { hostname: string; now: Date }): Promise<DomainResult<DomainView>> {
  const normalized = normalizeHostname(request.hostname);
  if (!normalized.ok) return notConnected(request.hostname);
  const { hostname } = normalized;
  const project = await loadDomainProject(request.projectId, request.userId);
  if (!project.ok) return project;
  const owner = await findDomainOwner(hostname);
  if (owner?.projectId !== project.value.id) return notConnected(hostname);
  const target = { vercelProjectId: project.value.vercelProjectId, hostname };
  const current = await getProjectDomain(project.value.credentials, target);
  if (!current.ok) return domainFailure(502, "VERCEL_DOMAIN_FAILED", current.message);

  const verified = current.value.verified ? current : await verifyProjectDomain(project.value.credentials, target);
  const domain = verified.ok ? verified.value : current.value;
  const state = await readDomainState({ project: project.value, domain, verifyError: verified.ok ? null : verified.message, now: request.now });
  const view = await updateDomain(project.value.id, hostname, state);
  return view ? { ok: true, value: view } : notConnected(hostname);
}

export async function removeDomain(request: DomainRequest & { hostname: string }): Promise<DomainResult<null>> {
  const normalized = normalizeHostname(request.hostname);
  if (!normalized.ok) return notConnected(request.hostname);
  const { hostname } = normalized;
  const project = await loadDomainProject(request.projectId, request.userId);
  if (!project.ok) return project;
  const owner = await findDomainOwner(hostname);
  if (owner?.projectId !== project.value.id) return notConnected(hostname);
  const removed = await removeProjectDomain(project.value.credentials, { vercelProjectId: project.value.vercelProjectId, hostname });
  if (!removed.ok) return domainFailure(502, "VERCEL_DOMAIN_FAILED", removed.message);
  await deleteDomain(project.value.id, hostname);
  return { ok: true, value: null };
}
