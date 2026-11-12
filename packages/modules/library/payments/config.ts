import type { PaymentsConfig } from "./core/schema";

export default {
  "provider": "razorpay",
  "currency": "INR",
  "price": {
    "resource": "products",
    "amountField": "price"
  },
  "checkoutMode": "one-time",
  "maxQuantity": 10
} satisfies PaymentsConfig;
