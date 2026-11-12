import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import mongoose, { Schema } from "mongoose";
import { useTestDatabase } from "../../test-support/db";
import { HttpError, errorResponse, handle, jsonResponse, requireUser } from "../../auth/core";
import { POST as signIn } from "../../auth/core/routes/sign-in";
import { ensureUser } from "../../auth/core/services";
import { assertCan, can, evaluateAccess, listScope, listScopeFor, rbacConfig, requireRole } from "../core";
import { hooks } from "../extend";
import { cookieFrom, jsonRequest } from "../../auth/test/helpers";
import { RbacConfigSchema } from "../core/schema";

const database = useTestDatabase("rbac");


interface OrderRecord {
  ownerId: string;
  item: string;
}

const OrderModel =
  (mongoose.models.TestOrder as mongoose.Model<OrderRecord> | undefined) ??
  mongoose.model<OrderRecord>("TestOrder", new Schema<OrderRecord>({ ownerId: String, item: String }));

const listOrders = handle(async (request) => {
  const user = await requireUser(request);
  const scope = listScope(user, "orders.list");
  if (scope === "none") throw new HttpError(403, "FORBIDDEN", "You do not have permission to do this");
  const filter: Record<string, string> = scope === "own" ? { ownerId: user.id } : {};
  const orders = await OrderModel.find(filter).lean();
  return jsonResponse({ orders: orders.map((order) => order.item).sort() });
});

const refundOrder = handle(async (request) => {
  const user = await requireUser(request);
  assertCan(user, "orders.refund");
  return jsonResponse({ ok: true, by: user.role });
});

const adminOnly = handle(async (request) => {
  const user = await requireRole(request, "admin");
  return jsonResponse({ ok: true, user: user.email });
});

const PASSWORD = "a long enough password";

async function cookieFor(email: string, role: string): Promise<string> {
  await ensureUser({ email, password: PASSWORD, role });
  const response = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email, password: PASSWORD } }), undefined);
  return cookieFrom(response);
}

beforeAll(async () => {
  await database.setup();
  rbacConfig.permissions["orders.list"] = ["admin", "owner"];
  rbacConfig.permissions["orders.refund"] = ["admin"];
}, 60_000);
afterAll(database.teardown);

describe("evaluateAccess", () => {
  const user = { id: "u1", email: "a@example.com", role: "customer" };
  const matrix: ReadonlyArray<readonly [string, readonly string[] | undefined, string | undefined, boolean]> = [
    ["role match", ["admin", "customer"], undefined, true],
    ["role miss", ["admin"], undefined, false],
    ["owner of the resource", ["owner"], "u1", true],
    ["owner of someone else's", ["owner"], "u2", false],
    ["owner without a resource", ["owner"], undefined, false],
    ["public", ["public"], undefined, true],
    ["authenticated", ["authenticated"], undefined, true],
    ["unknown action denies", undefined, undefined, false],
  ];
  for (const [name, entries, ownerId, expected] of matrix) {
    test(name, () => expect(evaluateAccess(entries, { user, ownerId })).toBe(expected));
  }

  test("anonymous users only get public", () => {
    expect(evaluateAccess(["public"], { user: null })).toBe(true);
    expect(evaluateAccess(["authenticated", "customer", "owner"], { user: null, ownerId: "u1" })).toBe(false);
  });

  test("listScopeFor distinguishes all, own and none", () => {
    expect(listScopeFor(["admin", "owner"], { ...user, role: "admin" })).toBe("all");
    expect(listScopeFor(["admin", "owner"], user)).toBe("own");
    expect(listScopeFor(["admin"], user)).toBe("none");
    expect(listScopeFor(["public"], null)).toBe("all");
    expect(listScopeFor(["owner"], null)).toBe("none");
  });
});

describe("orders: who sees and does what", () => {
  test("an admin sees every order and a customer sees only their own", async () => {
    const adminCookie = await cookieFor("boss@example.com", "admin");
    const aliceCookie = await cookieFor("alice@example.com", "customer");
    const bobCookie = await cookieFor("bob@example.com", "customer");
    const alice = await mongoose.model("User").findOne({ email: "alice@example.com" });
    const bob = await mongoose.model("User").findOne({ email: "bob@example.com" });
    await OrderModel.create([
      { ownerId: String(alice?._id), item: "alice-1" },
      { ownerId: String(alice?._id), item: "alice-2" },
      { ownerId: String(bob?._id), item: "bob-1" },
    ]);
    const asAdmin = (await (await listOrders(jsonRequest("/orders", "GET", { cookie: adminCookie }), undefined)).json()) as { orders: string[] };
    const asAlice = (await (await listOrders(jsonRequest("/orders", "GET", { cookie: aliceCookie }), undefined)).json()) as { orders: string[] };
    const asBob = (await (await listOrders(jsonRequest("/orders", "GET", { cookie: bobCookie }), undefined)).json()) as { orders: string[] };
    expect(asAdmin.orders).toEqual(["alice-1", "alice-2", "bob-1"]);
    expect(asAlice.orders).toEqual(["alice-1", "alice-2"]);
    expect(asBob.orders).toEqual(["bob-1"]);
  }, 120_000);

  test("a customer gets 403 on an admin action and an anonymous visitor gets 401", async () => {
    const customer = await cookieFor("carol@example.com", "customer");
    const forbidden = await refundOrder(jsonRequest("/orders/1/refund", "POST", { cookie: customer }), undefined);
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toMatchObject({ error: { code: "FORBIDDEN", details: { action: "orders.refund" } } });
    expect((await refundOrder(jsonRequest("/orders/1/refund", "POST"), undefined)).status).toBe(401);
    expect((await adminOnly(jsonRequest("/admin", "GET", { cookie: customer }), undefined)).status).toBe(403);
    const admin = await cookieFor("boss2@example.com", "admin");
    expect((await refundOrder(jsonRequest("/orders/1/refund", "POST", { cookie: admin }), undefined)).status).toBe(200);
    expect((await adminOnly(jsonRequest("/admin", "GET", { cookie: admin }), undefined)).status).toBe(200);
  }, 120_000);

  test("adding a manager is a settings change only: the new role gets exactly what the settings give it", async () => {
    const manager = { id: "m1", email: "m@example.com", role: "manager" };
    expect(can(manager, "orders.refund")).toBe(false);
    const patched = { roles: [...rbacConfig.roles, "manager"], permissions: { ...rbacConfig.permissions, "orders.refund": ["admin", "manager"] } };
    expect(RbacConfigSchema.safeParse(patched).success).toBe(true);
    const savedRoles = rbacConfig.roles;
    const savedRefund = rbacConfig.permissions["orders.refund"];
    rbacConfig.permissions["orders.refund"] = ["admin", "manager"];
    expect(can(manager, "orders.refund")).toBe(true);
    expect(can(manager, "orders.list")).toBe(false);
    rbacConfig.permissions["orders.refund"] = savedRefund ?? [];
    expect(rbacConfig.roles).toBe(savedRoles);
  });
});

describe("the canAccess hook and the schema", () => {
  test("a hook that returns a boolean decides, and undefined falls through to the settings", async () => {
    const user = { id: "u9", email: "z@example.com", role: "customer" };
    hooks.canAccess = ({ action }) => (action === "orders.refund" ? true : undefined);
    expect(can(user, "orders.refund")).toBe(true);
    expect(can(user, "orders.list")).toBe(false);
    delete hooks.canAccess;
    expect(can(user, "orders.refund")).toBe(false);
  });

  test("the schema rejects unknown roles in permissions, keyword role names and duplicate roles", () => {
    const base = { roles: ["admin"], permissions: {} };
    expect(RbacConfigSchema.safeParse({ ...base, permissions: { "orders.update": ["manager"] } }).success).toBe(false);
    expect(RbacConfigSchema.safeParse({ roles: ["owner"], permissions: {} }).success).toBe(false);
    expect(RbacConfigSchema.safeParse({ roles: ["admin", "admin"], permissions: {} }).success).toBe(false);
    expect(RbacConfigSchema.safeParse({ ...base, permissions: { "orders": ["admin"] } }).success).toBe(false);
    expect(RbacConfigSchema.safeParse({ ...base, permissions: { "orders.update": ["admin", "owner", "public"] } }).success).toBe(true);
  });

  test("errors carry the one error shape", async () => {
    const response = errorResponse(new HttpError(403, "FORBIDDEN", "no"), "req-1");
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN", message: "no", details: {}, requestId: "req-1" } });
  });
});
