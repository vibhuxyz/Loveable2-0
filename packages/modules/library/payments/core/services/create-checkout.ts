import { createHash } from "node:crypto";
import { HttpError, type AuthUser } from "@/modules/auth/core";
import { readRecordForServer } from "@/modules/crud/core";
import { createProviderOrder } from "../gateway";
import { multiplyMinor } from "../money";
import { PaymentOrderModel, type OrderRecord } from "../models";
import { paymentsConfig } from "../settings";
import { connectDb } from "@/lib/mongoose";
import { markOrderCreationFailed } from "./transition-order";

export interface CheckoutInput {
  readonly itemId: string;
  readonly quantity: number;
  readonly idempotencyKey: string;
}

export interface CheckoutResult {
  readonly orderId: string;
  readonly providerOrderId: string;
  readonly keyId: string;
  readonly amountMinor: string;
  readonly currency: string;
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function resultOf(order: OrderRecord & { _id: unknown }): CheckoutResult {
  return { orderId: String(order._id), providerOrderId: order.providerOrderId ?? "", keyId: order.providerKeyId ?? "", amountMinor: String(order.amountMinor), currency: order.currency };
}

async function replayExisting(existing: OrderRecord & { _id: unknown }, requestHash: string): Promise<CheckoutResult> {
  if (existing.requestHash !== requestHash) throw new HttpError(409, "IDEMPOTENCY_CONFLICT", "This Idempotency-Key was already used for a different checkout");
  if (existing.status === "failed") throw new HttpError(502, "PAYMENT_GATEWAY_REJECTED", "This checkout could not be started. Try again with a new Idempotency-Key.");
  if (!existing.providerOrderId) throw new HttpError(409, "REQUEST_IN_PROGRESS", "This checkout is still being set up");
  return resultOf(existing);
}

async function priceOf(itemId: string, quantity: number): Promise<{ amountMinor: number }> {
  if (quantity > paymentsConfig.maxQuantity) throw new HttpError(422, "QUANTITY_TOO_LARGE", `You can buy at most ${paymentsConfig.maxQuantity} at a time`);
  const item = await readRecordForServer(paymentsConfig.price.resource, itemId);
  if (!item) throw new HttpError(404, "ITEM_NOT_FOUND", "This item does not exist");
  const money = multiplyMinor(item[paymentsConfig.price.amountField], quantity);
  if (!money.ok) throw new HttpError(422, "PRICE_NOT_AVAILABLE", money.reason);
  return { amountMinor: money.amountMinor };
}

export async function createCheckout(user: AuthUser, input: CheckoutInput): Promise<CheckoutResult> {
  await connectDb();
  const requestHash = createHash("sha256").update(JSON.stringify([input.itemId, input.quantity])).digest("hex");
  const existing = await PaymentOrderModel.findOne({ userId: user.id, idempotencyKey: input.idempotencyKey }).lean();
  if (existing) return replayExisting(existing, requestHash);
  const { amountMinor } = await priceOf(input.itemId, input.quantity);
  let order;
  try {
    order = await PaymentOrderModel.create({
      userId: user.id,
      resource: paymentsConfig.price.resource,
      itemId: input.itemId,
      quantity: input.quantity,
      amountMinor,
      currency: paymentsConfig.currency,
      idempotencyKey: input.idempotencyKey,
      requestHash,
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    throw new HttpError(409, "REQUEST_IN_PROGRESS", "This checkout is already being set up");
  }
  const orderId = String(order._id);
  try {
    const provider = await createProviderOrder({ amountMinor, currency: paymentsConfig.currency, receipt: orderId, idempotencyKey: `order-${orderId}` });
    if (provider.amountMinor !== String(amountMinor) || provider.currency !== paymentsConfig.currency) {
      throw new HttpError(502, "PAYMENT_GATEWAY_INVALID_RESPONSE", "The payment service returned a different amount");
    }
    await PaymentOrderModel.updateOne({ _id: orderId }, { $set: { providerOrderId: provider.orderId, providerKeyId: provider.keyId } });
    return { orderId, providerOrderId: provider.orderId, keyId: provider.keyId, amountMinor: String(amountMinor), currency: paymentsConfig.currency };
  } catch (error) {
    await markOrderCreationFailed(orderId, error instanceof HttpError ? error.code : "UNKNOWN");
    throw error;
  }
}
