import { createHmac } from "node:crypto";
import { ORIGIN } from "../../auth/test/helpers";

export const WEBHOOK_SECRET = "whsec_test_secret";

export function webhookRequest(event: { id: string; body: unknown; secret?: string; signature?: string }): Request {
  const raw = typeof event.body === "string" ? event.body : JSON.stringify(event.body);
  const signature = event.signature ?? createHmac("sha256", event.secret ?? WEBHOOK_SECRET).update(raw).digest("hex");
  return new Request(`${ORIGIN}/api/payments/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-razorpay-signature": signature, "x-razorpay-event-id": event.id },
    body: raw,
  });
}

export function paymentEvent(type: string, providerOrderId: string, amountMinor: number, currency: string, paymentId = "pay_test1"): unknown {
  return { event: type, payload: { payment: { entity: { id: paymentId, order_id: providerOrderId, amount: amountMinor, currency } } } };
}
