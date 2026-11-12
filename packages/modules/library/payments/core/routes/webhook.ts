import { HttpError, handle, jsonResponse, log } from "@/modules/auth/core";
import { webhookSecret } from "../env";
import { verifyWebhookSignature } from "../signature";
import { applyPaymentEvent, type PaymentEvent } from "../services";
import { WebhookBodySchema } from "./schemas";

const PAID_EVENTS: readonly string[] = ["payment.captured", "order.paid"];
const FAILED_EVENTS: readonly string[] = ["payment.failed"];
const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) throw new HttpError(400, "INVALID_WEBHOOK", "The webhook body is not valid JSON");
    throw error;
  }
}

export const POST = handle(async (request, _context, requestId) => {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const eventId = request.headers.get("x-razorpay-event-id") ?? "";
  if (!EVENT_ID_PATTERN.test(eventId)) throw new HttpError(400, "INVALID_WEBHOOK", "The webhook is missing its event id");
  if (!verifyWebhookSignature(webhookSecret(), rawBody, signature)) {
    log("warn", "payment webhook rejected: bad signature", { requestId, eventId });
    throw new HttpError(400, "INVALID_WEBHOOK_SIGNATURE", "The webhook signature is not valid");
  }
  const parsed = WebhookBodySchema.safeParse(parseJson(rawBody));
  const isPaid = parsed.success && PAID_EVENTS.includes(parsed.data.event);
  const isFailed = parsed.success && FAILED_EVENTS.includes(parsed.data.event);
  if (!parsed.success || (!isPaid && !isFailed)) return jsonResponse({ received: true, ignored: true });
  const entity = parsed.data.payload.payment.entity;
  const event: PaymentEvent = {
    eventId,
    eventType: parsed.data.event,
    kind: isPaid ? "paid" : "failed",
    providerOrderId: entity.order_id,
    providerPaymentId: entity.id,
    amountMinor: String(entity.amount),
    currency: entity.currency,
  };
  const result = await applyPaymentEvent(event);
  log("info", "payment webhook processed", { requestId, eventId, outcome: result.outcome, isDuplicate: result.isDuplicate });
  return jsonResponse({ received: true, outcome: result.outcome, duplicate: result.isDuplicate });
});
