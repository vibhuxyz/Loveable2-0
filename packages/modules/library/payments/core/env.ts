import { HttpError } from "@/modules/auth/core";

export function webhookSecret(): string {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(503, "WEBHOOK_NOT_CONFIGURED", "Set RAZORPAY_WEBHOOK_SECRET to receive payment webhooks");
  return secret;
}
