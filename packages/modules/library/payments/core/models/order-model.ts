import { Schema, model, models, type Model } from "mongoose";
import { MAX_AMOUNT_MINOR, ORDER_COLLECTION } from "../constants";
import { ORDER_STATUSES, type OrderStatus } from "../types";

export interface OrderRecord {
  userId: string;
  resource: string;
  itemId: string;
  quantity: number;
  amountMinor: number;
  currency: string;
  status: OrderStatus;
  idempotencyKey: string;
  requestHash: string;
  providerOrderId: string | null;
  providerKeyId: string | null;
  providerPaymentId: string | null;
  failureReason: string | null;
  paidAt: Date | null;
  fulfilledAt: Date | null;
  fulfillClaimedAt: Date | null;
  createdAt: Date;
}

const orderSchema = new Schema<OrderRecord>(
  {
    userId: { type: String, required: true, index: true },
    resource: { type: String, required: true },
    itemId: { type: String, required: true },
    quantity: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    amountMinor: { type: Number, required: true, validate: Number.isInteger, min: 1, max: MAX_AMOUNT_MINOR },
    currency: { type: String, required: true },
    status: { type: String, enum: ORDER_STATUSES, required: true, default: "pending" },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    providerOrderId: { type: String, default: null },
    providerKeyId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    failureReason: { type: String, default: null },
    paidAt: { type: Date, default: null },
    fulfilledAt: { type: Date, default: null },
    fulfillClaimedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: ORDER_COLLECTION },
);
orderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ providerOrderId: 1 }, { unique: true, partialFilterExpression: { providerOrderId: { $type: "string" } } });

export const PaymentOrderModel = (models.PaymentOrder as Model<OrderRecord> | undefined) ?? model<OrderRecord>("PaymentOrder", orderSchema);
