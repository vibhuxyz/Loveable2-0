import { DnsRecordSchema, type DnsRecord } from "@repo/contracts";
import { prisma } from "@repo/db";
import { z } from "zod";
import type { DomainStatus } from "./domain-records";
import type { DomainView } from "./types";

export const MAX_LISTED_DOMAINS = 50;

const StoredRecordsSchema = z.array(DnsRecordSchema);

const DOMAIN_FIELDS = { hostname: true, status: true, dnsRecords: true, lastError: true, lastCheckedAt: true } as const;

type DomainRow = { hostname: string; status: DomainStatus; dnsRecords: unknown; lastError: string | null; lastCheckedAt: Date | null };

function toView(row: DomainRow): DomainView {
  return {
    hostname: row.hostname,
    status: row.status,
    records: StoredRecordsSchema.parse(row.dnsRecords),
    lastError: row.lastError,
    lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
  };
}

export interface DomainState {
  readonly status: DomainStatus;
  readonly records: readonly DnsRecord[];
  readonly lastError: string | null;
  readonly checkedAt: Date;
}

export async function listDomains(projectId: string): Promise<DomainView[]> {
  const rows = await prisma.projectDomain.findMany({
    where: { projectId },
    orderBy: [{ createdAt: "asc" }, { hostname: "asc" }],
    take: MAX_LISTED_DOMAINS,
    select: DOMAIN_FIELDS,
  });
  return rows.map(toView);
}

export function countDomains(projectId: string): Promise<number> {
  return prisma.projectDomain.count({ where: { projectId } });
}

export function findDomainOwner(hostname: string): Promise<{ projectId: string } | null> {
  return prisma.projectDomain.findUnique({ where: { hostname }, select: { projectId: true } });
}

export async function createDomain(projectId: string, hostname: string, state: DomainState): Promise<DomainView> {
  const row = await prisma.projectDomain.create({
    data: { projectId, hostname, status: state.status, dnsRecords: [...state.records], lastError: state.lastError, lastCheckedAt: state.checkedAt },
    select: DOMAIN_FIELDS,
  });
  return toView(row);
}

export async function updateDomain(projectId: string, hostname: string, state: DomainState): Promise<DomainView | null> {
  const updated = await prisma.projectDomain.updateMany({
    where: { projectId, hostname },
    data: { status: state.status, dnsRecords: [...state.records], lastError: state.lastError, lastCheckedAt: state.checkedAt },
  });
  if (updated.count === 0) return null;
  const row = await prisma.projectDomain.findUnique({ where: { hostname }, select: DOMAIN_FIELDS });
  return row ? toView(row) : null;
}

export async function deleteDomain(projectId: string, hostname: string): Promise<boolean> {
  const deleted = await prisma.projectDomain.deleteMany({ where: { projectId, hostname } });
  return deleted.count > 0;
}
