import type { Endpoint } from "@repo/admin-crud";
import { apiPathsIn, isUnderPrefix, pathMatches } from "./api-paths";
import { MAX_MISMATCHES, OTHER_API_PREFIXES } from "./constants";
import type { ContractMismatch } from "./types";

export interface ContractCheckInput {
  readonly endpoints: readonly Endpoint[];
  readonly apiPrefixes: readonly string[];
  readonly routeSources: ReadonlyMap<string, string | undefined>;
  readonly uiSources: ReadonlyMap<string, string>;
}

export function routeFileFor(path: string): string {
  return `src/app${path}/route.ts`;
}

function exportsMethod(source: string, method: string): boolean {
  const declared = new RegExp(`^export\\s+(?:async\\s+)?(?:function|const|let)\\s+${method}\\b`, "m");
  const listed = new RegExp(`^export\\s*\\{[^}]*\\b${method}\\b[^}]*\\}`, "m");
  return declared.test(source) || listed.test(source);
}

export function scopedEndpoints(endpoints: readonly Endpoint[], apiPrefixes: readonly string[]): Endpoint[] {
  return endpoints.filter((endpoint) => apiPrefixes.some((prefix) => isUnderPrefix(endpoint.path, prefix)));
}

function routeMismatches(input: ContractCheckInput): ContractMismatch[] {
  return scopedEndpoints(input.endpoints, input.apiPrefixes).flatMap((endpoint): ContractMismatch[] => {
    const file = routeFileFor(endpoint.path);
    const source = input.routeSources.get(file);
    if (source === undefined) return [{ kind: "missing-route", file, detail: `${endpoint.method} ${endpoint.path} has no route file` }];
    if (exportsMethod(source, endpoint.method)) return [];
    return [{ kind: "missing-method", file, detail: `${endpoint.method} ${endpoint.path} is not exported` }];
  });
}

function isKnownPath(path: string, endpoints: readonly Endpoint[]): boolean {
  if (OTHER_API_PREFIXES.some((prefix) => isUnderPrefix(path, prefix))) return true;
  return endpoints.some((endpoint) => pathMatches(path, endpoint.path));
}

function uiMismatches(input: ContractCheckInput): ContractMismatch[] {
  return [...input.uiSources]
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([file, source]) =>
      apiPathsIn(source)
        .filter((path) => !isKnownPath(path, input.endpoints))
        .map((path): ContractMismatch => ({ kind: "unknown-endpoint", file, detail: `calls ${path}, which is not in src/contracts/endpoints.ts` })),
    );
}

function uniqueMismatches(mismatches: readonly ContractMismatch[]): ContractMismatch[] {
  const byKey = new Map(mismatches.map((mismatch) => [`${mismatch.file}\u0000${mismatch.detail}`, mismatch]));
  return [...byKey.values()];
}

export function checkFeatureContract(input: ContractCheckInput): ContractMismatch[] {
  return uniqueMismatches([...routeMismatches(input), ...uiMismatches(input)]).slice(0, MAX_MISMATCHES);
}

export function mismatchLine(mismatch: ContractMismatch): string {
  return `${mismatch.file}: ${mismatch.detail}`;
}
