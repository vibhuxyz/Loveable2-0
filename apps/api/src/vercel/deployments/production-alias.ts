import { vercelFetch, vercelUrl } from "../api-client";
import type { VercelCredentials } from "../types";

const BRANCH_ALIAS_MARKER = "-git-";

export function pickAlias(aliases: readonly (string | undefined)[] | undefined): string | null {
  const usable = (aliases ?? []).filter(
    (alias): alias is string => Boolean(alias) && !alias?.includes(BRANCH_ALIAS_MARKER),
  );
  if (usable.length === 0) return null;
  return usable.reduce((best, alias) => (alias.length < best.length ? alias : best));
}

interface ProjectAliases {
  alias?: { domain?: string }[];
  targets?: { production?: { alias?: string[] } };
}

export async function productionAlias(input: {
  deploymentAliases: string[] | undefined;
  vercelProjectId: string | null;
  credentials: VercelCredentials;
}): Promise<string | null> {
  const fromDeploy = pickAlias(input.deploymentAliases);
  if (fromDeploy || !input.vercelProjectId) return fromDeploy;

  const url = vercelUrl(`/v9/projects/${input.vercelProjectId}`, input.credentials.teamId);
  const response = await vercelFetch(input.credentials, url);
  if (!response.ok) return null;

  const project = (await response.json()) as ProjectAliases;
  return pickAlias(project.targets?.production?.alias) ?? pickAlias(project.alias?.map((a) => a.domain));
}
