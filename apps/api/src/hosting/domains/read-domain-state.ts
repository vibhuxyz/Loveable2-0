import { getDomainConfig, type VercelProjectDomain } from "../../vercel";
import type { DomainProject } from "./domain-project";
import { domainRecords, domainStatus } from "./domain-records";
import type { DomainState } from "./domains-repo";

export async function readDomainState(input: {
  project: DomainProject;
  domain: VercelProjectDomain;
  verifyError: string | null;
  now: Date;
}): Promise<DomainState> {
  const target = { vercelProjectId: input.project.vercelProjectId, hostname: input.domain.name };
  const config = await getDomainConfig(input.project.credentials, target);
  const configValue = config.ok ? config.value : null;
  return {
    status: domainStatus(input.domain, configValue),
    records: domainRecords(input.domain, configValue),
    lastError: input.verifyError ?? (config.ok ? null : config.message),
    checkedAt: input.now,
  };
}
