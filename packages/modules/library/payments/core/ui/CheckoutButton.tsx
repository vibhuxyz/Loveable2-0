"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { API_BASE_PATH } from "../constants";
import { loadRazorpay, type RazorpaySuccess } from "./use-razorpay";

interface CheckoutBody {
  checkout?: { orderId: string; keyId: string; providerOrderId: string; amountMinor: string; currency: string };
  error?: { message?: string };
}

export interface CheckoutButtonProps extends Omit<ButtonProps, "onClick" | "isLoading" | "children"> {
  readonly itemId: string;
  readonly quantity?: number;
  readonly siteName: string;
  readonly children?: ReactNode;
}

async function post(path: string, body: unknown, idempotencyKey?: string): Promise<Response> {
  return fetch(`${API_BASE_PATH}/${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) }, body: JSON.stringify(body) });
}

export function CheckoutButton({ itemId, quantity = 1, siteName, children = "Buy now", ...buttonProps }: CheckoutButtonProps) {
  const router = useRouter();
  const idempotencyKey = useRef<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPaid(orderId: string, response: RazorpaySuccess) {
    await post("verify", { orderId, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature });
    idempotencyKey.current = null;
    router.push(`/orders/${orderId}`);
  }

  async function startCheckout() {
    setIsLoading(true);
    setError(null);
    idempotencyKey.current ??= crypto.randomUUID();
    try {
      const response = await post("checkout", { itemId, quantity }, idempotencyKey.current);
      const body = (await response.json()) as CheckoutBody;
      if (!response.ok || !body.checkout) {
        setError(body.error?.message ?? "Could not start checkout");
        if (response.status !== 409 && response.status !== 502) idempotencyKey.current = null;
        setIsLoading(false);
        return;
      }
      const { checkout } = body;
      const Razorpay = await loadRazorpay();
      new Razorpay({
        key: checkout.keyId,
        order_id: checkout.providerOrderId,
        amount: checkout.amountMinor,
        currency: checkout.currency,
        name: siteName,
        handler: (paid) => void onPaid(checkout.orderId, paid),
        modal: { ondismiss: () => setIsLoading(false) },
      }).open();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not start checkout");
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button {...buttonProps} isLoading={isLoading} onClick={startCheckout}>
        {children}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
