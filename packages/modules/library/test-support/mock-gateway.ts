import { createHmac } from "node:crypto";
import {
  RuntimeCreateRazorpayOrderRequestSchema,
  RuntimeCreateRazorpayOrderResponseSchema,
  RuntimePaymentStatusResponseSchema,
  RuntimeVerifyRazorpayPaymentRequestSchema,
} from "@repo/contracts";

export const MOCK_TOKEN = "mock-integration-token";
export const MOCK_KEY_ID = "rzp_test_mock";
export const MOCK_KEY_SECRET = "mock_key_secret";

interface StoredOrder {
  readonly orderId: string;
  readonly amountMinor: string;
  readonly currency: string;
}

export interface MockGateway {
  readonly url: string;
  readonly orderRequests: { idempotencyKey: string; body: unknown }[];
  failNextOrder(): void;
  signPayment(orderId: string, paymentId: string): string;
  stop(): void;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export function startMockGateway(port = 0): MockGateway {
  const byKey = new Map<string, StoredOrder>();
  const byId = new Map<string, StoredOrder>();
  const orderRequests: MockGateway["orderRequests"] = [];
  let shouldFailNext = false;
  let counter = 0;

  async function createOrder(request: Request): Promise<Response> {
    const key = request.headers.get("idempotency-key") ?? "";
    const parsed = RuntimeCreateRazorpayOrderRequestSchema.safeParse(await request.json());
    if (!parsed.success || !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) return json({ error: { code: "INVALID_INPUT" } }, 400);
    orderRequests.push({ idempotencyKey: key, body: parsed.data });
    if (shouldFailNext) {
      shouldFailNext = false;
      return json({ error: { code: "PAYMENT_PROVIDER_REJECTED" } }, 502);
    }
    const stored = byKey.get(key) ?? { orderId: `order_mock${(counter += 1)}`, amountMinor: parsed.data.amountMinor, currency: parsed.data.currency };
    byKey.set(key, stored);
    byId.set(stored.orderId, stored);
    return json(
      RuntimeCreateRazorpayOrderResponseSchema.parse({ ...stored, keyId: MOCK_KEY_ID, environment: "development", credentialMode: "BYOK" }),
      201,
    );
  }

  async function verifyPayment(request: Request): Promise<Response> {
    const parsed = RuntimeVerifyRazorpayPaymentRequestSchema.safeParse(await request.json());
    if (!parsed.success) return json({ error: { code: "INVALID_INPUT" } }, 400);
    const stored = byId.get(parsed.data.orderId);
    if (!stored) return json({ error: { code: "PAYMENT_ORDER_NOT_FOUND" } }, 404);
    const expected = createHmac("sha256", MOCK_KEY_SECRET).update(`${parsed.data.orderId}|${parsed.data.paymentId}`).digest("hex");
    if (expected !== parsed.data.signature.toLowerCase()) return json({ error: { code: "INVALID_PAYMENT_SIGNATURE" } }, 400);
    return json(RuntimePaymentStatusResponseSchema.parse({ ...stored, paymentId: parsed.data.paymentId, status: "captured" }));
  }

  const server = Bun.serve({
    port,
    async fetch(request) {
      if (request.headers.get("authorization") !== `Bearer ${MOCK_TOKEN}`) return json({ error: { code: "UNAUTHORIZED" } }, 401);
      const path = new URL(request.url).pathname;
      if (request.method === "POST" && path === "/v1/integrations/razorpay/orders") return createOrder(request);
      if (request.method === "POST" && path === "/v1/integrations/razorpay/verify") return verifyPayment(request);
      return json({ error: { code: "NOT_FOUND" } }, 404);
    },
  });

  return {
    url: `http://localhost:${server.port}`,
    orderRequests,
    failNextOrder: () => {
      shouldFailNext = true;
    },
    signPayment: (orderId, paymentId) => createHmac("sha256", MOCK_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex"),
    stop: () => void server.stop(true),
  };
}
