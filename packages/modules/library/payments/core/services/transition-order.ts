import { PaymentOrderModel } from "../models";
import type { OrderView } from "../types";
import { toOrderView } from "./order-view";

export interface Transition {
  readonly order: OrderView;
  readonly didTransition: boolean;
}

export async function markOrderPaid(input: { providerOrderId: string; providerPaymentId: string }): Promise<Transition | null> {
  const paid = await PaymentOrderModel.findOneAndUpdate(
    { providerOrderId: input.providerOrderId, status: "pending" },
    { $set: { status: "paid", paidAt: new Date(), providerPaymentId: input.providerPaymentId } },
    { returnDocument: "after" },
  );
  if (paid) return { order: toOrderView(paid), didTransition: true };
  const current = await PaymentOrderModel.findOne({ providerOrderId: input.providerOrderId });
  return current ? { order: toOrderView(current), didTransition: false } : null;
}

export async function markOrderFailed(input: { providerOrderId: string; reason: string }): Promise<Transition | null> {
  const failed = await PaymentOrderModel.findOneAndUpdate(
    { providerOrderId: input.providerOrderId, status: "pending" },
    { $set: { status: "failed", failureReason: input.reason } },
    { returnDocument: "after" },
  );
  if (failed) return { order: toOrderView(failed), didTransition: true };
  const current = await PaymentOrderModel.findOne({ providerOrderId: input.providerOrderId });
  return current ? { order: toOrderView(current), didTransition: false } : null;
}

export async function markOrderCreationFailed(orderId: string, reason: string): Promise<void> {
  await PaymentOrderModel.updateOne({ _id: orderId, status: "pending", providerOrderId: null }, { $set: { status: "failed", failureReason: reason } });
}
