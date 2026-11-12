import { Schema, model, models, type Model } from "mongoose";

export interface PaymentEventRecord {
  eventId: string;
  eventType: string;
  providerOrderId: string | null;
  outcome: string;
  receivedAt: Date;
}

const paymentEventSchema = new Schema<PaymentEventRecord>({
  eventId: { type: String, required: true, unique: true },
  eventType: { type: String, required: true },
  providerOrderId: { type: String, default: null },
  outcome: { type: String, required: true },
  receivedAt: { type: Date, required: true },
});

export const PaymentEventModel =
  (models.PaymentEvent as Model<PaymentEventRecord> | undefined) ?? model<PaymentEventRecord>("PaymentEvent", paymentEventSchema);
