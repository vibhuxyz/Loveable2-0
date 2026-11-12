import { z } from "zod";

export const PAYMENT_PROVIDERS = ["razorpay"] as const;
export const CHECKOUT_MODES = ["one-time"] as const;

const RESOURCE_KEY_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;
const FIELD_NAME_PATTERN = /^[a-z][A-Za-z0-9]{0,39}$/;
const MAX_QUANTITY = 99;

export const PaymentsConfigSchema = z.strictObject({
  provider: z.enum(PAYMENT_PROVIDERS),
  currency: z.string().regex(/^[A-Z]{3}$/),
  price: z.strictObject({
    resource: z.string().regex(RESOURCE_KEY_PATTERN),
    amountField: z.string().regex(FIELD_NAME_PATTERN),
  }),
  checkoutMode: z.enum(CHECKOUT_MODES),
  maxQuantity: z.number().int().min(1).max(MAX_QUANTITY),
});

export type PaymentsConfig = z.infer<typeof PaymentsConfigSchema>;
