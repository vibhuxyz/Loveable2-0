import { z } from "zod";
import { vercelErrorMessage, vercelFetch, vercelUrl } from "./api-client";
import type { VercelCredentials } from "./types";

const NOT_FOUND = 404;

const ProjectDomainSchema = z.object({
  name: z.string(),
  apexName: z.string(),
  verified: z.boolean(),
  verification: z.array(z.object({ type: z.string(), domain: z.string(), value: z.string() })).optional(),
});
export type VercelProjectDomain = z.infer<typeof ProjectDomainSchema>;

const RankedValueSchema = z.object({ rank: z.number(), value: z.union([z.string(), z.array(z.string())]) });
const DomainConfigSchema = z.object({
  misconfigured: z.boolean(),
  recommendedCNAME: z.array(RankedValueSchema).default([]),
  recommendedIPv4: z.array(RankedValueSchema).default([]),
});
export type VercelDomainConfig = z.infer<typeof DomainConfigSchema>;

export type VercelResult<T> = { ok: true; value: T } | { ok: false; status: number; message: string };

interface DomainTarget {
  readonly vercelProjectId: string;
  readonly hostname: string;
}

function domainPath(target: DomainTarget, version: "v9" | "v10", suffix = ""): string {
  return `/${version}/projects/${encodeURIComponent(target.vercelProjectId)}/domains/${encodeURIComponent(target.hostname)}${suffix}`;
}

async function parsed<T>(response: Response, schema: z.ZodType<T>, failure: string): Promise<VercelResult<T>> {
  if (!response.ok) return { ok: false, status: response.status, message: await vercelErrorMessage(response, failure) };
  return { ok: true, value: schema.parse(await response.json()) };
}

export async function addProjectDomain(credentials: VercelCredentials, target: DomainTarget): Promise<VercelResult<VercelProjectDomain>> {
  const url = vercelUrl(`/v10/projects/${encodeURIComponent(target.vercelProjectId)}/domains`, credentials.teamId);
  const response = await vercelFetch(credentials, url, { method: "POST", body: { name: target.hostname } });
  return parsed(response, ProjectDomainSchema, `Could not add ${target.hostname}`);
}

export async function getProjectDomain(credentials: VercelCredentials, target: DomainTarget): Promise<VercelResult<VercelProjectDomain>> {
  const response = await vercelFetch(credentials, vercelUrl(domainPath(target, "v9"), credentials.teamId));
  return parsed(response, ProjectDomainSchema, `Could not read ${target.hostname}`);
}

export async function verifyProjectDomain(credentials: VercelCredentials, target: DomainTarget): Promise<VercelResult<VercelProjectDomain>> {
  const url = vercelUrl(domainPath(target, "v9", "/verify"), credentials.teamId);
  const response = await vercelFetch(credentials, url, { method: "POST" });
  return parsed(response, ProjectDomainSchema, `Could not verify ${target.hostname}`);
}

export async function getDomainConfig(credentials: VercelCredentials, target: DomainTarget): Promise<VercelResult<VercelDomainConfig>> {
  const url = vercelUrl(`/v6/domains/${encodeURIComponent(target.hostname)}/config`, credentials.teamId);
  url.searchParams.set("projectIdOrName", target.vercelProjectId);
  const response = await vercelFetch(credentials, url);
  return parsed(response, DomainConfigSchema, `Could not read DNS setup for ${target.hostname}`);
}

export async function removeProjectDomain(credentials: VercelCredentials, target: DomainTarget): Promise<VercelResult<null>> {
  const response = await vercelFetch(credentials, vercelUrl(domainPath(target, "v9"), credentials.teamId), { method: "DELETE" });
  if (response.ok || response.status === NOT_FOUND) return { ok: true, value: null };
  return { ok: false, status: response.status, message: await vercelErrorMessage(response, `Could not remove ${target.hostname}`) };
}
