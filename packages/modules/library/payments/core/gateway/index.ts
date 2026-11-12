import { callGateway } from "@/modules/auth/core";
import { GatewayOrderResponseSchema, GatewayPaymentStatusSchema, type GatewayOrderResponse, type GatewayPaymentStatus } from "./schemas";

export interface ProviderOrderRequest {
  readonly amountMinor: number;
  readonly currency: string;
  readonly receipt: string;
  readonly idempotencyKey: string;
}

export function createProviderOrder(request: ProviderOrderRequest): Promise<GatewayOrderResponse> {
  const { amountMinor, currency, receipt, idempotencyKey } = request;
  return callGateway("razorpay/orders", { amountMinor: String(amountMinor), currency, receipt }, GatewayOrderResponseSchema, idempotencyKey);
}

export interface PaymentProof {
  readonly orderId: string;
  readonly paymentId: string;
  readonly signature: string;
}

export function verifyProviderPayment(proof: PaymentProof): Promise<GatewayPaymentStatus> {
  return callGateway("razorpay/verify", proof, GatewayPaymentStatusSchema);
}

export type { GatewayOrderResponse, GatewayPaymentStatus } from "./schemas";
