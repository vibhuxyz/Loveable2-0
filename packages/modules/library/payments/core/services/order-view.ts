import type { HydratedDocument } from "mongoose";
import type { OrderRecord } from "../models";
import type { OrderView } from "../types";

export function toOrderView(doc: HydratedDocument<OrderRecord>): OrderView {
  return {
    id: String(doc._id),
    userId: doc.userId,
    resource: doc.resource,
    itemId: doc.itemId,
    quantity: doc.quantity,
    amountMinor: String(doc.amountMinor),
    currency: doc.currency,
    status: doc.status,
  };
}
