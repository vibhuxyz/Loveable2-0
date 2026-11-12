import { HttpError } from "../http";

export interface GatewayEnv {
  readonly apiUrl: string;
  readonly integrationToken: string;
}

export function gatewayEnv(): GatewayEnv {
  const apiUrl = process.env.APPWRITE_API_URL;
  const integrationToken = process.env.APPWRITE_INTEGRATION_TOKEN;
  if (!apiUrl || !integrationToken) {
    throw new HttpError(503, "GATEWAY_NOT_CONFIGURED", "The platform gateway is not configured: set APPWRITE_API_URL and APPWRITE_INTEGRATION_TOKEN");
  }
  return { apiUrl: apiUrl.replace(/\/+$/, ""), integrationToken };
}
