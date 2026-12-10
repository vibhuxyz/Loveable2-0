import { GATEWAY_AUTH, INTEGRATION_CONTRACTS, type IntegrationContract } from "./contract";

function renderOne(contract: IntegrationContract): string {
  const env = `Server env: ${contract.requiredEnv.join(", ")}.`;
  if (contract.kind === "in-app") return [`${contract.provider}: ${contract.summary}`, env].join("\n");
  const routes = contract.routes.map((route) => `- ${route.method} ${route.path} body ${route.body} → ${route.returns}`);
  return [`${contract.provider} (gateway):`, ...routes, env, GATEWAY_AUTH].join("\n");
}

export function findIntegrationContract(provider: string): IntegrationContract | undefined {
  return INTEGRATION_CONTRACTS.find((contract) => contract.provider === provider);
}

export function renderIntegrationContract(provider: string): string | undefined {
  const contract = findIntegrationContract(provider);
  return contract ? renderOne(contract) : undefined;
}

export function renderGatewayRouteList(): string {
  const routes = INTEGRATION_CONTRACTS.flatMap((contract) => (contract.kind === "gateway" ? contract.routes.map((route) => `${route.method} ${route.path}`) : []));
  return `${routes.join(", ")}. These are the only gateway routes: there is none for sign-in, accounts, sessions or app data.`;
}

export function knownIntegrationProviders(): string[] {
  return INTEGRATION_CONTRACTS.map((contract) => contract.provider).sort();
}
