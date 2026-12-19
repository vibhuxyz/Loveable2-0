import type { DnsRecord, ProjectDomain } from "@repo/contracts";
import type { VercelDomainConfig, VercelProjectDomain } from "../../vercel";

export type DomainStatus = ProjectDomain["status"];

const APEX_RECORD_NAME = "@";

type RankedValue = VercelDomainConfig["recommendedIPv4"][number];

function preferredValue(values: readonly RankedValue[]): string | null {
  const best = [...values].sort((a, b) => a.rank - b.rank)[0];
  if (!best) return null;
  return Array.isArray(best.value) ? (best.value[0] ?? null) : best.value;
}

function relativeName(fqdn: string, apexName: string): string {
  if (fqdn === apexName) return APEX_RECORD_NAME;
  const suffix = `.${apexName}`;
  return fqdn.endsWith(suffix) ? fqdn.slice(0, -suffix.length) : fqdn;
}

function routingRecord(domain: VercelProjectDomain, config: VercelDomainConfig): DnsRecord | null {
  const isApex = domain.name === domain.apexName;
  const value = preferredValue(isApex ? config.recommendedIPv4 : config.recommendedCNAME);
  if (!value) return null;
  return { type: isApex ? "A" : "CNAME", name: relativeName(domain.name, domain.apexName), value, purpose: "routing" };
}

function verificationRecords(domain: VercelProjectDomain): DnsRecord[] {
  if (domain.verified) return [];
  return (domain.verification ?? [])
    .filter((challenge) => challenge.type === "TXT")
    .map((challenge) => ({ type: "TXT", name: relativeName(challenge.domain, domain.apexName), value: challenge.value, purpose: "verification" }));
}

export function domainRecords(domain: VercelProjectDomain, config: VercelDomainConfig | null): DnsRecord[] {
  const routing = config ? routingRecord(domain, config) : null;
  return [...(routing ? [routing] : []), ...verificationRecords(domain)];
}

export function domainStatus(domain: VercelProjectDomain, config: VercelDomainConfig | null): DomainStatus {
  if (!domain.verified) return "PENDING_VERIFICATION";
  if (!config || config.misconfigured) return "PENDING_DNS";
  return "ACTIVE";
}
