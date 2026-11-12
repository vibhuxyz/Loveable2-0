import { hooks } from "../../extend";
import { PaymentEventModel, PaymentOrderModel } from "../models";
import { fulfilPaidOrder } from "./fulfil";
import { markOrderFailed, markOrderPaid } from "./transition-order";

export type PaymentEventKind = "paid" | "failed";

export interface PaymentEvent {
  readonly eventId: string;
  readonly eventType: string;
  readonly kind: PaymentEventKind;
  readonly providerOrderId: string;
  readonly providerPaymentId: string;
  readonly amountMinor: string;
  readonly currency: string;
}

export type EventOutcome = "paid" | "failed" | "already-resolved" | "unknown-order" | "amount-mismatch";

async function logEvent(event: PaymentEvent, outcome: EventOutcome): Promise<boolean> {
  const previous = await PaymentEventModel.findOneAndUpdate(
    { eventId: event.eventId },
    { $setOnInsert: { eventType: event.eventType, providerOrderId: event.providerOrderId, outcome, receivedAt: new Date() } },
    { upsert: true, returnDocument: "before" },
  );
  return previous !== null;
}

async function outcomeOf(event: PaymentEvent): Promise<EventOutcome> {
  const order = await PaymentOrderModel.findOne({ providerOrderId: event.providerOrderId });
  if (!order) return "unknown-order";
  if (String(order.amountMinor) !== event.amountMinor || order.currency !== event.currency) return "amount-mismatch";
  if (event.kind === "failed") {
    const failed = await markOrderFailed({ providerOrderId: event.providerOrderId, reason: "payment.failed" });
    if (failed?.didTransition) await hooks.onPaymentFailed?.(failed.order);
    return failed?.didTransition ? "failed" : "already-resolved";
  }
  const paid = await markOrderPaid({ providerOrderId: event.providerOrderId, providerPaymentId: event.providerPaymentId });
  if (!paid || paid.order.status !== "paid") return "already-resolved";
  await fulfilPaidOrder(paid.order);
  return paid.didTransition ? "paid" : "already-resolved";
}

export async function applyPaymentEvent(event: PaymentEvent): Promise<{ outcome: EventOutcome; isDuplicate: boolean }> {
  const outcome = await outcomeOf(event);
  const isDuplicate = await logEvent(event, outcome);
  return { outcome, isDuplicate };
}
