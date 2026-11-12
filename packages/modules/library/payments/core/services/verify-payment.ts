import { HttpError, type AuthUser } from "@/modules/auth/core";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/mongoose";
import { verifyProviderPayment, type PaymentProof } from "../gateway";
import { PaymentOrderModel } from "../models";
import type { OrderView } from "../types";
import { fulfilPaidOrder } from "./fulfil";
import { toOrderView } from "./order-view";
import { markOrderPaid } from "./transition-order";

export async function verifyPayment(user: AuthUser, input: { orderId: string; paymentId: string; signature: string }): Promise<OrderView> {
  await connectDb();
  const order = isValidObjectId(input.orderId) ? await PaymentOrderModel.findOne({ _id: input.orderId, userId: user.id }) : null;
  if (!order || !order.providerOrderId) throw new HttpError(404, "ORDER_NOT_FOUND", "This order does not exist");
  const proof: PaymentProof = { orderId: order.providerOrderId, paymentId: input.paymentId, signature: input.signature };
  const confirmed = await verifyProviderPayment(proof);
  const isMatch = confirmed.orderId === order.providerOrderId && confirmed.amountMinor === String(order.amountMinor) && confirmed.currency === order.currency;
  if (!isMatch || confirmed.status !== "captured") return toOrderView(order);
  const paid = await markOrderPaid({ providerOrderId: order.providerOrderId, providerPaymentId: input.paymentId });
  if (paid?.order.status === "paid") await fulfilPaidOrder(paid.order);
  return paid?.order ?? toOrderView(order);
}
