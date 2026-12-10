import type { Endpoint } from "./types";

function endpointLine(endpoint: Endpoint): string {
  return `  { method: "${endpoint.method}", path: "${endpoint.path}", access: "${endpoint.access}" },`;
}

export function endpointsContractSource(endpoints: readonly Endpoint[]): string {
  return `export const API_ENDPOINTS = [
${endpoints.map(endpointLine).join("\n")}
] as const;

export type ApiEndpoint = (typeof API_ENDPOINTS)[number];
`;
}
