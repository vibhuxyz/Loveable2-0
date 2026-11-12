import { MAX_AMOUNT_MINOR } from "./constants";

export type MoneyResult = { ok: true; amountMinor: number } | { ok: false; reason: string };

export function multiplyMinor(unitMinor: unknown, quantity: number): MoneyResult {
  if (typeof unitMinor !== "number" || !Number.isSafeInteger(unitMinor) || unitMinor < 1) {
    return { ok: false, reason: "The item has no valid price in minor units" };
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1) return { ok: false, reason: "The quantity must be a whole number of at least 1" };
  const amountMinor = unitMinor * quantity;
  if (!Number.isSafeInteger(amountMinor) || amountMinor > MAX_AMOUNT_MINOR) return { ok: false, reason: "The total is larger than a payment can be" };
  return { ok: true, amountMinor };
}
