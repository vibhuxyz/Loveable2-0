import { resolveSandboxRuntimeEnv } from "@repo/db";
import { INTEGRATION_GATEWAY_URL } from "./gateway-url";

export function resolveProjectAppEnv(projectId: string): Promise<Record<string, string>> {
  return resolveSandboxRuntimeEnv({ projectId, environment: "development", gatewayApiUrl: INTEGRATION_GATEWAY_URL });
}
