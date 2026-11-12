import { OrderStatus } from "../ui";

export function OrderPage({ orderId }: { orderId: string }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-linear-to-b from-primary/10 to-background p-6">
      <OrderStatus orderId={orderId} />
    </main>
  );
}
