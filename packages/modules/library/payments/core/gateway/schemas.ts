import { z } from "zod";

export const GatewayOrderResponseSchema = z.object({
  orderId: z.string().min(1),
  amountMinor: z.string().regex(/^[1-9][0-9]{0,11}$/),
  currency: z.string().regex(/^[A-Z]{3}$/),
  keyId: z.string().min(1),
  environment: z.enum(["development", "preview", "production"]),
  credentialMode: z.enum(["APPWRITE_MANAGED", "BYOK"]),
});

export const GatewayPaymentStatusSchema = z.object({
  orderId: z.string(),
  paymentId: z.string().nullable(),
  status: z.enum(["created", "authorized", "captured", "failed"]),
  amountMinor: z.string(),
  currency: z.string(),
});

export type GatewayOrderResponse = z.infer<typeof GatewayOrderResponseSchema>;
export type GatewayPaymentStatus = z.infer<typeof GatewayPaymentStatusSchema>;
