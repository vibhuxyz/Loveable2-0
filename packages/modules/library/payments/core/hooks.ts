import type { OrderView } from "./types";

export interface PaymentsHooks {
  onPaymentSucceeded(order: OrderView): Promise<void> | void;
  onPaymentFailed(order: OrderView): Promise<void> | void;
}
