import { hooks } from "../../extend";
import { FULFILMENT_CLAIM_TTL_MS } from "../constants";
import { PaymentOrderModel } from "../models";
import type { OrderView } from "../types";

export async function fulfilPaidOrder(order: OrderView): Promise<boolean> {
  const now = Date.now();
  const claimed = await PaymentOrderModel.findOneAndUpdate(
    {
      _id: order.id,
      status: "paid",
      fulfilledAt: null,
      $or: [{ fulfillClaimedAt: null }, { fulfillClaimedAt: { $lt: new Date(now - FULFILMENT_CLAIM_TTL_MS) } }],
    },
    { $set: { fulfillClaimedAt: new Date(now) } },
    { returnDocument: "after" },
  );
  if (!claimed) return false;
  try {
    await hooks.onPaymentSucceeded?.(order);
  } catch (error) {
    await PaymentOrderModel.updateOne({ _id: order.id }, { $set: { fulfillClaimedAt: null } });
    throw error;
  }
  await PaymentOrderModel.updateOne({ _id: order.id }, { $set: { fulfilledAt: new Date() } });
  return true;
}
