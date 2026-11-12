import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { useTestDatabase } from "../../test-support/db";
import { MOCK_TOKEN, startMockGateway, type MockGateway } from "../../test-support/mock-gateway";
import { cookieFrom, jsonRequest } from "../../auth/test/helpers";
import { POST as signIn } from "../../auth/core/routes/sign-in";
import { ensureUser } from "../../auth/core/services";
import { crudConfig } from "../../crud/core/settings";
import { POST as createProduct } from "../../crud/core/routes/collection";
import { rbacConfig } from "../../rbac/core";
import { hooks } from "../extend";
import { POST as checkout } from "../core/routes/checkout";
import { GET_ONE as readOrder, GET as listOrders } from "../core/routes/orders";
import { POST as verify } from "../core/routes/verify";
import { POST as webhook } from "../core/routes/webhook";
import { multiplyMinor } from "../core/money";
import { PaymentOrderModel } from "../core/models";
import { PaymentsConfigSchema } from "../core/schema";
import { paymentsConfig } from "../core/settings";
import { orderStatusView } from "../core/ui/order-status-view";
import { WEBHOOK_SECRET, paymentEvent, webhookRequest } from "./helpers";

const database = useTestDatabase("payments");
const PASSWORD = "a long enough password";
type Json = Record<string, any>;

let gateway: MockGateway;
let alice = "";
let bob = "";
let admin = "";
let lampId = "";
let freeId = "";
let sequence = 0;

async function cookieFor(email: string, role: string): Promise<string> {
  await ensureUser({ email, password: PASSWORD, role });
  return cookieFrom(await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email, password: PASSWORD } }), undefined));
}

function key(): string {
  sequence += 1;
  return `test-key-${sequence}-${crypto.randomUUID()}`;
}

async function buy(cookie: string | undefined, body: unknown, idempotencyKey: string | null = key()) {
  const request = jsonRequest("/api/payments/checkout", "POST", { cookie, body });
  if (idempotencyKey) request.headers.set("idempotency-key", idempotencyKey);
  const response = await checkout(request, undefined);
  return { status: response.status, json: (await response.json()) as Json };
}

async function startOrder(quantity = 1) {
  const response = await buy(alice, { itemId: lampId, quantity });
  return response.json.checkout as { orderId: string; providerOrderId: string; amountMinor: string; currency: string };
}

async function send(event: Parameters<typeof webhookRequest>[0]) {
  const response = await webhook(webhookRequest(event), undefined);
  return { status: response.status, json: (await response.json()) as Json };
}

async function statusOf(orderId: string): Promise<string | undefined> {
  return (await PaymentOrderModel.findById(orderId).lean())?.status;
}

beforeAll(async () => {
  gateway = startMockGateway();
  process.env.APPWRITE_API_URL = gateway.url;
  process.env.APPWRITE_INTEGRATION_TOKEN = MOCK_TOKEN;
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
  await database.setup();
  crudConfig.resources.products = {
    label: "Products",
    fields: { name: { type: "String", label: "Name", required: true }, price: { type: "Int", label: "Price", required: true, min: 0 } },
    access: { list: ["public"], read: ["public"], create: ["admin"], update: ["admin"], delete: ["admin"] },
    listFields: ["name", "price"],
    searchFields: [],
    filterFields: [],
    pageSize: 10,
  };
  for (const role of ["admin", "customer"]) if (!rbacConfig.roles.includes(role)) rbacConfig.roles.push(role);
  [admin, alice, bob] = await Promise.all([cookieFor("boss@example.com", "admin"), cookieFor("alice@example.com", "customer"), cookieFor("bob@example.com", "customer")]);
  const make = async (name: string, price: number) => {
    const response = await createProduct(jsonRequest("/api/crud/products", "POST", { cookie: admin, body: { name, price } }), { params: Promise.resolve({ resource: "products" }) });
    return String(((await response.json()) as Json).item.id);
  };
  lampId = await make("Lamp", 4900);
  freeId = await make("Freebie", 0);
}, 120_000);
afterAll(async () => {
  gateway.stop();
  await database.teardown();
});

describe("checkout", () => {
  test("the amount is the server's price times the quantity, in minor units", async () => {
    const response = await buy(alice, { itemId: lampId, quantity: 3 });
    expect(response.status).toBe(201);
    expect(response.json.checkout).toMatchObject({ amountMinor: "14700", currency: "INR", keyId: "rzp_test_mock" });
    const sent = gateway.orderRequests.at(-1)?.body as Json;
    expect(sent).toMatchObject({ amountMinor: "14700", currency: "INR" });
    expect(typeof sent.amountMinor).toBe("string");
  }, 30_000);

  test("a client cannot name an amount, a currency or unknown fields", async () => {
    for (const extra of [{ amountMinor: "1" }, { amount: 1 }, { currency: "USD" }]) {
      expect((await buy(alice, { itemId: lampId, ...extra })).status).toBe(400);
    }
  }, 30_000);

  test("refuses anonymous buyers, missing idempotency keys, bad ids, unknown items and unpriced items", async () => {
    expect((await buy(undefined, { itemId: lampId })).status).toBe(401);
    expect((await buy(alice, { itemId: lampId }, null)).json.error.code).toBe("INVALID_IDEMPOTENCY_KEY");
    expect((await buy(alice, { itemId: "nope" })).status).toBe(400);
    expect((await buy(alice, { itemId: "a".repeat(24) })).json.error.code).toBe("ITEM_NOT_FOUND");
    expect((await buy(alice, { itemId: freeId })).json.error.code).toBe("PRICE_NOT_AVAILABLE");
    expect((await buy(alice, { itemId: lampId, quantity: paymentsConfig.maxQuantity + 1 })).status).toBe(400);
    expect((await buy(alice, { itemId: lampId, quantity: 0 })).status).toBe(400);
  }, 60_000);

  test("repeating a request with the same key creates one order and one provider order", async () => {
    const sameKey = key();
    const before = gateway.orderRequests.length;
    const first = await buy(alice, { itemId: lampId, quantity: 2 }, sameKey);
    const second = await buy(alice, { itemId: lampId, quantity: 2 }, sameKey);
    expect(second.json.checkout.orderId).toBe(first.json.checkout.orderId);
    expect(gateway.orderRequests.length - before).toBe(1);
    expect((await buy(alice, { itemId: lampId, quantity: 5 }, sameKey)).json.error.code).toBe("IDEMPOTENCY_CONFLICT");
    expect(await PaymentOrderModel.countDocuments({ idempotencyKey: sameKey })).toBe(1);
  }, 60_000);

  test("two simultaneous identical requests still make exactly one provider order", async () => {
    const sameKey = key();
    const before = gateway.orderRequests.length;
    const results = await Promise.all([buy(alice, { itemId: lampId }, sameKey), buy(alice, { itemId: lampId }, sameKey)]);
    expect(results.map((result) => result.status).filter((status) => status === 201).length).toBeGreaterThanOrEqual(1);
    expect(results.every((result) => [201, 409].includes(result.status))).toBe(true);
    expect(gateway.orderRequests.length - before).toBe(1);
  }, 60_000);

  test("a provider failure marks the order failed, replays as an error, and a new key works", async () => {
    gateway.failNextOrder();
    const failingKey = key();
    const failed = await buy(alice, { itemId: lampId }, failingKey);
    expect([failed.status, failed.json.error.code]).toEqual([502, "PAYMENT_GATEWAY_REJECTED"]);
    expect((await PaymentOrderModel.findOne({ idempotencyKey: failingKey }).lean())?.status).toBe("failed");
    expect((await buy(alice, { itemId: lampId }, failingKey)).status).toBe(502);
    expect((await buy(alice, { itemId: lampId })).status).toBe(201);
  }, 60_000);

  test("switching the currency in settings is all it takes", async () => {
    expect(PaymentsConfigSchema.safeParse({ ...paymentsConfig, currency: "usd" }).success).toBe(false);
    const saved = paymentsConfig.currency;
    paymentsConfig.currency = "USD";
    const response = await buy(alice, { itemId: lampId });
    paymentsConfig.currency = saved;
    expect(response.json.checkout.currency).toBe("USD");
    expect((gateway.orderRequests.at(-1)?.body as Json).currency).toBe("USD");
  }, 30_000);
});

describe("webhooks", () => {
  test("a bad or missing signature is rejected and changes nothing", async () => {
    const order = await startOrder();
    const body = paymentEvent("payment.captured", order.providerOrderId, 4900, "INR");
    const bad = await send({ id: "evt_bad1", body, signature: "0".repeat(64) });
    const wrongSecret = await send({ id: "evt_bad2", body, secret: "someone-elses-secret" });
    const malformed = await send({ id: "evt_bad3", body, signature: "xyz" });
    expect([bad.status, wrongSecret.status, malformed.status]).toEqual([400, 400, 400]);
    expect(bad.json.error.code).toBe("INVALID_WEBHOOK_SIGNATURE");
    expect(await statusOf(order.orderId)).toBe("pending");
  }, 30_000);

  test("a signed payment.captured marks the order paid and fulfils it once", async () => {
    const fulfilled: string[] = [];
    hooks.onPaymentSucceeded = (order) => void fulfilled.push(order.id);
    const order = await startOrder();
    const body = paymentEvent("payment.captured", order.providerOrderId, 4900, "INR");
    const first = await send({ id: "evt_ok1", body });
    expect([first.status, first.json.outcome, first.json.duplicate]).toEqual([200, "paid", false]);
    expect(await statusOf(order.orderId)).toBe("paid");
    const again = await send({ id: "evt_ok1", body });
    const otherEventSamePayment = await send({ id: "evt_ok2", body });
    expect([again.json.outcome, again.json.duplicate]).toEqual(["already-resolved", true]);
    expect(otherEventSamePayment.json.outcome).toBe("already-resolved");
    expect(fulfilled).toEqual([order.orderId]);
    delete hooks.onPaymentSucceeded;
  }, 30_000);

  test("the same webhook delivered five times at once fulfils exactly once", async () => {
    let calls = 0;
    hooks.onPaymentSucceeded = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 30));
    };
    const order = await startOrder();
    const body = paymentEvent("payment.captured", order.providerOrderId, 4900, "INR");
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => send({ id: "evt_race", body })));
    expect(results.every((result) => result.status === 200)).toBe(true);
    expect(calls).toBe(1);
    expect(await statusOf(order.orderId)).toBe("paid");
    expect((await PaymentOrderModel.findById(order.orderId).lean())?.fulfilledAt).not.toBeNull();
    delete hooks.onPaymentSucceeded;
  }, 30_000);

  test("a hook that fails is retried on the next delivery, not lost", async () => {
    let attempts = 0;
    hooks.onPaymentSucceeded = () => {
      attempts += 1;
      if (attempts === 1) throw new Error("mail server down");
    };
    const order = await startOrder();
    const body = paymentEvent("payment.captured", order.providerOrderId, 4900, "INR");
    expect((await send({ id: "evt_retry1", body })).status).toBe(500);
    expect(await statusOf(order.orderId)).toBe("paid");
    expect((await PaymentOrderModel.findById(order.orderId).lean())?.fulfilledAt).toBeNull();
    expect((await send({ id: "evt_retry2", body })).status).toBe(200);
    expect(attempts).toBe(2);
    expect((await PaymentOrderModel.findById(order.orderId).lean())?.fulfilledAt).not.toBeNull();
    delete hooks.onPaymentSucceeded;
  }, 30_000);

  test("an amount or currency that does not match the order is ignored", async () => {
    const order = await startOrder();
    const cheap = await send({ id: "evt_cheap", body: paymentEvent("payment.captured", order.providerOrderId, 100, "INR") });
    const wrongCurrency = await send({ id: "evt_cur", body: paymentEvent("payment.captured", order.providerOrderId, 4900, "USD") });
    expect([cheap.json.outcome, wrongCurrency.json.outcome]).toEqual(["amount-mismatch", "amount-mismatch"]);
    expect(await statusOf(order.orderId)).toBe("pending");
  }, 30_000);

  test("unknown orders, other event types and a signed body that is not JSON are handled without changing anything", async () => {
    expect((await send({ id: "evt_unknown", body: paymentEvent("payment.captured", "order_nobody", 1, "INR") })).json.outcome).toBe("unknown-order");
    expect((await send({ id: "evt_other", body: { event: "refund.created", payload: {} } })).json.ignored).toBe(true);
    expect((await send({ id: "evt_junk", body: "not json at all" })).json.error.code).toBe("INVALID_WEBHOOK");
    expect((await webhook(new Request(`http://localhost:3000/api/payments/webhook`, { method: "POST", body: "{}" }), undefined)).status).toBe(400);
  }, 30_000);

  test("payment.failed fails a pending order once, and a later capture cannot revive it", async () => {
    const failures: string[] = [];
    hooks.onPaymentFailed = (order) => void failures.push(order.id);
    const order = await startOrder();
    const failed = await send({ id: "evt_f1", body: paymentEvent("payment.failed", order.providerOrderId, 4900, "INR") });
    expect(failed.json.outcome).toBe("failed");
    await send({ id: "evt_f2", body: paymentEvent("payment.failed", order.providerOrderId, 4900, "INR") });
    const late = await send({ id: "evt_f3", body: paymentEvent("payment.captured", order.providerOrderId, 4900, "INR") });
    expect(late.json.outcome).toBe("already-resolved");
    expect(await statusOf(order.orderId)).toBe("failed");
    expect(failures).toEqual([order.orderId]);
    delete hooks.onPaymentFailed;
  }, 30_000);

  test("without a webhook secret the endpoint refuses to guess", async () => {
    const saved = process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    expect((await send({ id: "evt_nosecret", body: paymentEvent("payment.captured", "order_x", 1, "INR") })).json.error.code).toBe("WEBHOOK_NOT_CONFIGURED");
    process.env.RAZORPAY_WEBHOOK_SECRET = saved;
  });
});

describe("verify (checkout success callback)", () => {
  async function verifyAs(cookie: string, body: unknown) {
    const response = await verify(jsonRequest("/api/payments/verify", "POST", { cookie, body }), undefined);
    return { status: response.status, json: (await response.json()) as Json };
  }

  test("a signature the platform confirms marks the order paid; a wrong one does not", async () => {
    const order = await startOrder();
    const wrong = await verifyAs(alice, { orderId: order.orderId, paymentId: "pay_verify1", signature: "a".repeat(64) });
    expect(wrong.status).toBe(502);
    expect(await statusOf(order.orderId)).toBe("pending");
    const good = await verifyAs(alice, { orderId: order.orderId, paymentId: "pay_verify1", signature: gateway.signPayment(order.providerOrderId, "pay_verify1") });
    expect([good.status, good.json.order.status]).toEqual([200, "paid"]);
    expect(await statusOf(order.orderId)).toBe("paid");
  }, 30_000);

  test("someone else's order cannot be verified", async () => {
    const order = await startOrder();
    const response = await verifyAs(bob, { orderId: order.orderId, paymentId: "pay_x1", signature: gateway.signPayment(order.providerOrderId, "pay_x1") });
    expect(response.status).toBe(404);
    expect(await statusOf(order.orderId)).toBe("pending");
  }, 30_000);
});

describe("reading orders", () => {
  test("the owner can read an order, another customer cannot, and an admin only once settings allow it", async () => {
    const order = await startOrder();
    const read = async (cookie: string) => (await readOrder(jsonRequest(`/api/payments/orders/${order.orderId}`, "GET", { cookie }), { params: Promise.resolve({ id: order.orderId }) })).status;
    expect(await read(alice)).toBe(200);
    expect(await read(bob)).toBe(404);
    expect(await read(admin)).toBe(404);
    rbacConfig.permissions["payments.read"] = ["admin"];
    expect(await read(admin)).toBe(200);
    delete rbacConfig.permissions["payments.read"];
    const mine = (await (await listOrders(jsonRequest("/api/payments/orders", "GET", { cookie: alice }), undefined)).json()) as Json;
    expect(mine.orders.every((item: Json) => item.userId === mine.orders[0].userId)).toBe(true);
  }, 30_000);
});

describe("the rules that keep money safe", () => {
  test("amounts are whole minor units inside safe limits", () => {
    expect(multiplyMinor(4900, 3)).toEqual({ ok: true, amountMinor: 14700 });
    for (const unit of [0, -5, 1.5, "100", null, Number.NaN, 2 ** 53]) expect(multiplyMinor(unit, 1).ok).toBe(false);
    expect(multiplyMinor(500_000_000_000, 3).ok).toBe(false);
    expect(multiplyMinor(100, 0).ok).toBe(false);
  });

  test("only the transition file ever writes an order's status", () => {
    const coreDir = path.resolve(import.meta.dir, "../core");
    const writers: string[] = [];
    const walk = (directory: string) => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\$set:\s*\{[^}]*\bstatus:/.test(readFileSync(full, "utf8"))) writers.push(path.relative(coreDir, full));
      }
    };
    walk(coreDir);
    expect(writers).toEqual(["services/transition-order.ts"]);
  });

  test("the screen says Paid only when the server's status is paid", () => {
    expect(orderStatusView({ state: "loading" }).kind).toBe("checking");
    expect(orderStatusView({ state: "error", message: "x" }).kind).toBe("unavailable");
    expect(orderStatusView({ state: "loaded", status: "pending", hasTimedOut: false }).kind).toBe("waiting");
    expect(orderStatusView({ state: "loaded", status: "pending", hasTimedOut: true }).kind).toBe("unavailable");
    expect(orderStatusView({ state: "loaded", status: "failed", hasTimedOut: false }).kind).toBe("failed");
    expect(orderStatusView({ state: "loaded", status: "paid", hasTimedOut: false }).kind).toBe("paid");
    for (const state of [{ state: "loading" }, { state: "error", message: "x" }, { state: "loaded", status: "pending", hasTimedOut: false }] as const) {
      expect(orderStatusView(state).kind).not.toBe("paid");
    }
  });

  test("settings reject unknown providers, lower-case currencies and out-of-range quantities", () => {
    const base = { provider: "razorpay", currency: "INR", price: { resource: "products", amountField: "price" }, checkoutMode: "one-time", maxQuantity: 5 };
    expect(PaymentsConfigSchema.safeParse(base).success).toBe(true);
    expect(PaymentsConfigSchema.safeParse({ ...base, provider: "stripe" }).success).toBe(false);
    expect(PaymentsConfigSchema.safeParse({ ...base, currency: "rupees" }).success).toBe(false);
    expect(PaymentsConfigSchema.safeParse({ ...base, maxQuantity: 0 }).success).toBe(false);
    expect(PaymentsConfigSchema.safeParse({ ...base, checkoutMode: "subscription" }).success).toBe(false);
  });
});
