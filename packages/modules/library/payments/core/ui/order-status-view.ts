import type { OrderStatus } from "../types";

export type OrderStatusView =
  | { kind: "checking" }
  | { kind: "waiting" }
  | { kind: "paid" }
  | { kind: "failed" }
  | { kind: "unavailable"; message: string };

export type StatusFetch =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "loaded"; status: OrderStatus; hasTimedOut: boolean };

export function orderStatusView(fetchState: StatusFetch): OrderStatusView {
  switch (fetchState.state) {
    case "loading":
      return { kind: "checking" };
    case "error":
      return { kind: "unavailable", message: fetchState.message };
    case "loaded":
      if (fetchState.status === "paid") return { kind: "paid" };
      if (fetchState.status === "failed") return { kind: "failed" };
      return fetchState.hasTimedOut ? { kind: "unavailable", message: "We have not received confirmation of your payment yet. It may still arrive; check back soon." } : { kind: "waiting" };
    default: {
      const unhandled: never = fetchState;
      throw new Error(`Unhandled status fetch ${JSON.stringify(unhandled)}`);
    }
  }
}
