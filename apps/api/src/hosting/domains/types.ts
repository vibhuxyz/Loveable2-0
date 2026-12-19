import type { ProjectDomain } from "@repo/contracts";

export interface DomainFailure {
  readonly ok: false;
  readonly status: number;
  readonly code: string;
  readonly message: string;
}

export type DomainResult<T> = { ok: true; value: T } | DomainFailure;

export function domainFailure(status: number, code: string, message: string): DomainFailure {
  return { ok: false, status, code, message };
}

export type DomainView = ProjectDomain;
