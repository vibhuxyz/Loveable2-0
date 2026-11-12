"use client";

import { CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { orderStatusView } from "./order-status-view";
import { useOrderStatus } from "./use-order-status";

const AMOUNT_FORMATS = new Map<string, Intl.NumberFormat>();

function formatAmount(amountMinor: string, currency: string): string {
  const format = AMOUNT_FORMATS.get(currency) ?? new Intl.NumberFormat("en", { style: "currency", currency });
  AMOUNT_FORMATS.set(currency, format);
  const minorDigits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(Number(amountMinor) / 10 ** minorDigits);
}

export function OrderStatus({ orderId }: { orderId: string }) {
  const { fetchState, order } = useOrderStatus(orderId);
  const view = orderStatusView(fetchState);
  return (
    <Card className="w-full max-w-md rounded-3xl p-2">
      <CardHeader className="items-center text-center">
        {view.kind === "paid" && <CheckCircle2 aria-hidden="true" className="size-12 text-success" />}
        {view.kind === "failed" && <XCircle aria-hidden="true" className="size-12 text-destructive" />}
        {(view.kind === "waiting" || view.kind === "unavailable") && <Clock aria-hidden="true" className="size-12 text-muted-foreground" />}
        {view.kind === "checking" && <Skeleton className="size-12 rounded-full" />}
        <CardTitle role="heading" aria-level={1} className="text-2xl">
          {view.kind === "paid" && "Payment received"}
          {view.kind === "failed" && "Payment failed"}
          {view.kind === "waiting" && "Confirming your payment"}
          {view.kind === "checking" && "Loading your order"}
          {view.kind === "unavailable" && "We could not confirm this yet"}
        </CardTitle>
        <CardDescription role="status">
          {view.kind === "waiting" && (
            <span className="inline-flex items-center gap-2">
              <Spinner size="sm" decorative /> This usually takes a few seconds.
            </span>
          )}
          {view.kind === "unavailable" && view.message}
          {view.kind === "failed" && "Your card was not charged. You can try again."}
          {view.kind === "paid" && "Thank you. Your order is confirmed."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        {order && (
          <p className="flex items-center gap-3 text-lg font-medium text-foreground">
            {formatAmount(order.amountMinor, order.currency)}
            <Badge variant={view.kind === "paid" ? "default" : view.kind === "failed" ? "destructive" : "secondary"}>{view.kind === "paid" ? "Paid" : view.kind === "failed" ? "Failed" : "Pending"}</Badge>
          </p>
        )}
        <Button asChild variant="outline">
          <Link href="/">Back to the shop</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
