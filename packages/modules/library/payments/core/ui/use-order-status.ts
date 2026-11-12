"use client";

import { useEffect, useState } from "react";
import { API_BASE_PATH } from "../constants";
import type { OrderView } from "../types";
import type { StatusFetch } from "./order-status-view";

const POLL_INTERVAL_MS = 2000;
const MAX_POLLS = 30;

export function useOrderStatus(orderId: string): { fetchState: StatusFetch; order: OrderView | null } {
  const [fetchState, setFetchState] = useState<StatusFetch>({ state: "loading" });
  const [order, setOrder] = useState<OrderView | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll(count: number) {
      try {
        const response = await fetch(`${API_BASE_PATH}/orders/${orderId}`, { signal: controller.signal });
        const body = (await response.json()) as { order?: OrderView; error?: { message?: string } };
        if (!response.ok || !body.order) {
          setFetchState({ state: "error", message: body.error?.message ?? "Could not load this order" });
          return;
        }
        const hasTimedOut = count >= MAX_POLLS;
        setOrder(body.order);
        setFetchState({ state: "loaded", status: body.order.status, hasTimedOut });
        if (body.order.status === "pending" && !hasTimedOut) timer = setTimeout(() => poll(count + 1), POLL_INTERVAL_MS);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFetchState({ state: "error", message: "Could not reach the server" });
      }
    }
    poll(1);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [orderId]);

  return { fetchState, order };
}
