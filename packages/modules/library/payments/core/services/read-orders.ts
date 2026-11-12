import { isValidObjectId } from "mongoose";
import { HttpError, type AuthUser } from "@/modules/auth/core";
import { can } from "@/modules/rbac/core";
import { connectDb } from "@/lib/mongoose";
import { MAX_ORDERS_LISTED } from "../constants";
import { PaymentOrderModel } from "../models";
import type { OrderView } from "../types";
import { toOrderView } from "./order-view";

export async function getOrderFor(user: AuthUser, orderId: string): Promise<OrderView> {
  await connectDb();
  const order = isValidObjectId(orderId) ? await PaymentOrderModel.findById(orderId) : null;
  const isAllowed = order !== null && (order.userId === user.id || can(user, "payments.read", { ownerId: order.userId }));
  if (!order || !isAllowed) throw new HttpError(404, "ORDER_NOT_FOUND", "This order does not exist");
  return toOrderView(order);
}

export async function listOrdersFor(user: AuthUser): Promise<readonly OrderView[]> {
  await connectDb();
  const orders = await PaymentOrderModel.find({ userId: user.id }).sort({ createdAt: -1, _id: -1 }).limit(MAX_ORDERS_LISTED);
  return orders.map(toOrderView);
}
