import type { ModuleDefinition } from "../../src/definition";
import { PaymentsConfigSchema } from "./core/schema";

export const paymentsDefinition: ModuleDefinition = {
  manifest: {
    id: "payments",
    version: "1.0.1",
    title: "Payments",
    requires: ["auth", "crud"],
    provides: {
      models: ["PaymentOrder", "PaymentEvent"],
      routes: ["/api/payments/checkout", "/api/payments/webhook", "/api/payments/verify", "/api/payments/orders", "/api/payments/orders/[id]", "/orders/[id]"],
      components: ["CheckoutButton", "OrderStatus"],
      envVars: ["APPWRITE_API_URL", "APPWRITE_INTEGRATION_TOKEN", "RAZORPAY_WEBHOOK_SECRET"],
      tests: ["payments.flow.test.ts"],
    },
    hooks: ["onPaymentSucceeded", "onPaymentFailed"],
  },
  settingsSchema: PaymentsConfigSchema,
  hooksTypeName: "PaymentsHooks",
  dependencies: {},
};
