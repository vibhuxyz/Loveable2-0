export const ORDER_STATUSES = ["pending", "paid", "failed"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderView {
  readonly id: string;
  readonly userId: string;
  readonly resource: string;
  readonly itemId: string;
  readonly quantity: number;
  readonly amountMinor: string;
  readonly currency: string;
  readonly status: OrderStatus;
}
