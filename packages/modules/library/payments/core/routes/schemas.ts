import { z } from "zod";
import { paymentsConfig } from "../settings";

const OBJECT_ID = /^[a-f0-9]{24}$/;

export const CheckoutInputSchema = z.strictObject({
  itemId: z.string().regex(OBJECT_ID),
  quantity: z.number().int().min(1).max(paymentsConfig.maxQuantity).default(1),
});

export const VerifyInputSchema = z.strictObject({
  orderId: z.string().regex(OBJECT_ID),
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

export const WebhookBodySchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({
      entity: z.object({ id: z.string(), order_id: z.string(), amount: z.number().int(), currency: z.string() }),
    }),
  }),
});
