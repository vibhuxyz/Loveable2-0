import {
  INTEGRATION_ENVIRONMENTS,
  INTEGRATION_PROVIDERS,
  type EnvironmentOverviewResponse,
  type IntegrationCatalogResponse,
  type IntegrationProvider,
} from "@repo/contracts";

const NAMES = {
  mongodb: "MongoDB",
  auth: "Sign-in",
  cloudinary: "Cloudinary",
  email: "Brevo",
  razorpay: "Razorpay",
  "google-oauth": "Google sign-in",
  realtime: "Live updates",
  custom: "Custom connection",
} satisfies Record<IntegrationProvider, string>;

export const ENVIRONMENT_LABELS = {
  development: "Development",
  preview: "Preview",
  production: "Production",
} as const;

function describeConnection(provider: IntegrationProvider, status: string) {
  if (status === "connected" || status === "verified" || (provider === "google-oauth" && status === "configured")) {
    return "Connected";
  }
  if (status === "configured") return "Saved";
  if (status === "testing") return "Checking";
  if (status === "quota_exhausted") return "Limit reached";
  if (status === "invalid" || status === "test_failed") return "Needs attention";
  if (status === "production_configuration_required") return "Setup needed";
  return null;
}

function environmentStatuses(overview: EnvironmentOverviewResponse) {
  const statuses = new Map<string, string>();
  for (const item of overview.integrations) {
    statuses.set(item.provider, item.status);
  }
  if (overview.database?.source === "APPWRIGHT" || overview.database?.source === "BYOK") {
    if (!statuses.has("mongodb")) statuses.set("mongodb", "connected");
  }
  return statuses;
}

export function appConnections(overviews: readonly EnvironmentOverviewResponse[], catalog?: IntegrationCatalogResponse) {
  const statuses = new Map(overviews.map((item) => [item.environment, environmentStatuses(item)]));
  for (const item of catalog?.configurations ?? []) {
    const entries = statuses.get(item.environment) ?? new Map<string, string>();
    if (item.status === "quota_exhausted" || !entries.has(item.provider)) entries.set(item.provider, item.status);
    statuses.set(item.environment, entries);
  }
  return INTEGRATION_PROVIDERS.flatMap((provider) => {
    const locations = INTEGRATION_ENVIRONMENTS.flatMap((environment) => {
      const label = describeConnection(provider, statuses.get(environment)?.get(provider) ?? "");
      return label ? [{ environment, label }] : [];
    });
    return locations.length ? [{ provider, name: NAMES[provider], locations }] : [];
  });
}
