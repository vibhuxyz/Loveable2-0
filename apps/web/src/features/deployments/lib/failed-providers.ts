import type { IntegrationCatalogEntry, PreflightCheckItem } from "@repo/contracts";

export interface FailedProvider {
  readonly entry: IntegrationCatalogEntry;
  readonly message: string;
}

const CHECK_NAME_SUFFIX = /_[a-z]+$/;

export function failedProviders(
  checks: readonly PreflightCheckItem[],
  catalog: readonly IntegrationCatalogEntry[],
): FailedProvider[] {
  const entriesByProvider = new Map<string, IntegrationCatalogEntry>(
    catalog.map((entry) => [entry.provider, entry]),
  );
  const failures = new Map<string, FailedProvider>();
  for (const check of checks) {
    if (check.status !== "failed") continue;
    const entry = entriesByProvider.get(check.name.replace(CHECK_NAME_SUFFIX, ""));
    if (entry && !failures.has(entry.provider)) failures.set(entry.provider, { entry, message: check.message });
  }
  return [...failures.values()];
}
