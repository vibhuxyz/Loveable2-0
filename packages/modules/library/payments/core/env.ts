import { HttpError } from "@/modules/auth/core";

export interface PaymentsEnv {
  readonly apiUrl: string;
  readonly integrationToken: string;
}

export function gatewayEnv(): PaymentsEnv {
  const apiUrl = process.env.APPWRITE_API_URL;
  const integrationToken = process.env.APPWRITE_INTEGRATION_TOKEN;
  if (!apiUrl || !integrationToken) {
    throw new HttpError(503, "PAYMENTS_NOT_CONFIGURED", "Payments are not configured: set APPWRITE_API_URL and APPWRITE_INTEGRATION_TOKEN");
  }
  return { apiUrl: apiUrl.replace(/\/+$/, ""), integrationToken };
}

export function webhookSecret(): string {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(503, "WEBHOOK_NOT_CONFIGURED", "Set RAZORPAY_WEBHOOK_SECRET to receive payment webhooks");
  return secret;
}
