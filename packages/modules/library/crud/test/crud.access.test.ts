import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { useTestDatabase } from "../../test-support/db";
import { cookieFrom, jsonRequest } from "../../auth/test/helpers";
import { POST as signIn } from "../../auth/core/routes/sign-in";
import { ensureUser } from "../../auth/core/services";
import { rbacConfig } from "../../rbac/core";
import { hooks } from "../extend";
import { GET as listOrCreateGet, POST as createRecord } from "../core/routes/collection";
import { DELETE as removeRecord, GET as readRecord, PATCH as patchRecord } from "../core/routes/item";
import { CrudConfigSchema, type ResourceConfig } from "../core/schema";
import { crudConfig, findUnknownAccessEntries } from "../core/settings";

const database = useTestDatabase("crud");
const PASSWORD = "a long enough password";

const orders: ResourceConfig = {
  label: "Orders",
  singularLabel: "Order",
  fields: {
    item: { type: "String", label: "Item", required: true, maxLength: 80 },
    quantity: { type: "Int", label: "Quantity", required: true, min: 1, max: 99 },
    status: { type: "String", label: "Status", required: true, options: ["new", "paid", "shipped"] },
    gift: { type: "Boolean", label: "Gift", required: false },
    placedOn: { type: "DateTime", label: "Placed on", required: false },
  },
  access: { list: ["admin", "owner"], read: ["admin", "owner"], create: ["authenticated"], update: ["admin", "owner"], delete: ["admin"] },
  ownerField: "ownerId",
  listFields: ["item", "quantity", "status"],
  searchFields: ["item"],
  filterFields: ["status"],
  pageSize: 2,
};

const products: ResourceConfig = {
  label: "Products",
  fields: { name: { type: "String", label: "Name", required: true }, price: { type: "Int", label: "Price", required: true, min: 0 } },
  access: { list: ["public"], read: ["public"], create: ["admin"], update: ["admin"], delete: ["admin"] },
  listFields: ["name", "price"],
  searchFields: ["name"],
  filterFields: [],
  pageSize: 10,
};

type Json = Record<string, any>;

async function cookieFor(email: string, role: string): Promise<string> {
  await ensureUser({ email, password: PASSWORD, role });
  const response = await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email, password: PASSWORD } }), undefined);
  return cookieFrom(response);
}

function ctx<T>(params: T) {
  return { params: Promise.resolve(params) };
}

async function call(resource: string, method: "GET" | "POST", options: { cookie?: string; body?: unknown; query?: string; origin?: string | null } = {}) {
  const request = jsonRequest(`/api/crud/${resource}${options.query ?? ""}`, method, { cookie: options.cookie, body: options.body, origin: options.origin });
  const response = await (method === "GET" ? listOrCreateGet : createRecord)(request, ctx({ resource }));
  return { status: response.status, json: (await response.json().catch(() => null)) as Json | null };
}

async function item(resource: string, id: string, method: "GET" | "PATCH" | "DELETE", options: { cookie?: string; body?: unknown } = {}) {
  const request = jsonRequest(`/api/crud/${resource}/${id}`, method as "GET" | "POST", { cookie: options.cookie, body: options.body });
  const handler = { GET: readRecord, PATCH: patchRecord, DELETE: removeRecord }[method];
  const response = await handler(new Request(request.url, { method, headers: request.headers, body: request.body && method !== "GET" ? JSON.stringify(options.body) : undefined }), ctx({ resource, id }));
  return { status: response.status, json: (await response.json().catch(() => null)) as Json | null };
}

let admin = "";
let alice = "";
let bob = "";

beforeAll(async () => {
  await database.setup();
  crudConfig.resources.orders = orders;
  crudConfig.resources.products = products;
  for (const role of ["admin", "customer"]) if (!rbacConfig.roles.includes(role)) rbacConfig.roles.push(role);
  [admin, alice, bob] = await Promise.all([cookieFor("boss@example.com", "admin"), cookieFor("alice@example.com", "customer"), cookieFor("bob@example.com", "customer")]);
}, 120_000);
afterAll(database.teardown);

const validOrder = { item: "scarf", quantity: 2, status: "new" };

describe("products: public reads, admin writes", () => {
  test("every verb for every actor", async () => {
    expect((await call("products", "GET")).status).toBe(200);
    expect((await call("products", "POST", { body: { name: "Lamp", price: 4000 } })).status).toBe(401);
    expect((await call("products", "POST", { cookie: alice, body: { name: "Lamp", price: 4000 } })).status).toBe(403);
    const created = await call("products", "POST", { cookie: admin, body: { name: "Lamp", price: 4000 } });
    expect(created.status).toBe(201);
    const id = String(created.json?.item.id);
    expect((await item("products", id, "GET")).status).toBe(200);
    expect((await item("products", id, "PATCH", { body: { price: 1 } })).status).toBe(401);
    expect((await item("products", id, "PATCH", { cookie: alice, body: { price: 1 } })).status).toBe(403);
    expect((await item("products", id, "PATCH", { cookie: admin, body: { price: 4500 } })).json?.item.price).toBe(4500);
    expect((await item("products", id, "DELETE", { cookie: alice })).status).toBe(403);
    expect((await item("products", id, "DELETE", { cookie: admin })).status).toBe(204);
    expect((await item("products", id, "GET")).status).toBe(404);
  }, 60_000);
});

describe("orders: owner rules", () => {
  test("create stamps the owner, and a client cannot choose it", async () => {
    expect((await call("orders", "POST", { body: validOrder })).status).toBe(401);
    expect((await call("orders", "POST", { cookie: alice, body: { ...validOrder, ownerId: "someone-else" } })).status).toBe(400);
    const created = await call("orders", "POST", { cookie: alice, body: validOrder });
    expect(created.status).toBe(201);
    expect(created.json?.item.ownerId).toBeUndefined();
    const aliceList = await call("orders", "GET", { cookie: alice });
    expect(aliceList.json?.items.map((order: Json) => order.item)).toContain("scarf");
  }, 60_000);

  test("each customer sees only their own, an admin sees all, an anonymous visitor is refused", async () => {
    await call("orders", "POST", { cookie: bob, body: { item: "hat", quantity: 1, status: "new" } });
    const bobSees = ((await call("orders", "GET", { cookie: bob })).json?.items as Json[]).map((order) => order.item);
    const aliceSees = ((await call("orders", "GET", { cookie: alice })).json?.items as Json[]).map((order) => order.item);
    const adminSees = ((await call("orders", "GET", { cookie: admin, query: "?limit=100" })).json?.items as Json[]).map((order) => order.item);
    expect(bobSees).toEqual(["hat"]);
    expect(aliceSees).not.toContain("hat");
    expect(adminSees).toEqual(expect.arrayContaining(["scarf", "hat"]));
    expect((await call("orders", "GET")).status).toBe(401);
  }, 60_000);

  test("another customer's record looks missing (404), the owner and an admin can read and update it", async () => {
    const created = await call("orders", "POST", { cookie: alice, body: { item: "coat", quantity: 1, status: "new" } });
    const id = String(created.json?.item.id);
    expect((await item("orders", id, "GET", { cookie: bob })).status).toBe(404);
    expect((await item("orders", id, "PATCH", { cookie: bob, body: { status: "paid" } })).status).toBe(404);
    expect((await item("orders", id, "GET", { cookie: alice })).status).toBe(200);
    expect((await item("orders", id, "PATCH", { cookie: alice, body: { status: "paid" } })).json?.item.status).toBe("paid");
    expect((await item("orders", id, "PATCH", { cookie: admin, body: { status: "shipped" } })).status).toBe(200);
    expect((await item("orders", id, "DELETE", { cookie: alice })).status).toBe(403);
    expect((await item("orders", id, "DELETE", { cookie: admin })).status).toBe(204);
  }, 60_000);

  test("an owner who may read but not delete gets 403 on delete, not 404", async () => {
    const created = await call("orders", "POST", { cookie: alice, body: validOrder });
    const response = await item("orders", String(created.json?.item.id), "DELETE", { cookie: alice });
    expect(response.status).toBe(403);
    expect(response.json).toMatchObject({ error: { code: "FORBIDDEN", details: { action: "orders.delete" } } });
  }, 30_000);
});

describe("validation", () => {
  test("rejects missing, unknown, out-of-range and wrongly typed values with one error shape", async () => {
    const bodies: unknown[] = [{ item: "x", status: "new" }, { ...validOrder, colour: "red" }, { ...validOrder, quantity: 0 }, { ...validOrder, quantity: 1.5 }, { ...validOrder, status: "lost" }, { ...validOrder, item: "x".repeat(81) }, { ...validOrder, placedOn: "tomorrow" }];
    for (const body of bodies) {
      const response = await call("orders", "POST", { cookie: alice, body });
      expect([response.status, response.json?.error.code]).toEqual([400, "INVALID_INPUT"]);
    }
    const dated = await call("orders", "POST", { cookie: alice, body: { ...validOrder, gift: true, placedOn: "2026-11-13T10:00:00Z" } });
    expect(dated.status).toBe(201);
    expect(dated.json?.item).toMatchObject({ gift: true, placedOn: "2026-11-13T10:00:00.000Z" });
    const id = String(dated.json?.item.id);
    expect((await item("orders", id, "PATCH", { cookie: alice, body: {} })).json?.error.code).toBe("NOTHING_TO_UPDATE");
    expect((await item("orders", id, "PATCH", { cookie: alice, body: { ownerId: "x" } })).status).toBe(400);
  }, 60_000);

  test("refuses cross-origin writes and unknown resources", async () => {
    expect((await call("orders", "POST", { cookie: alice, body: validOrder, origin: "https://evil.example" })).status).toBe(403);
    expect((await call("nothing", "GET")).json?.error.code).toBe("RESOURCE_NOT_FOUND");
    expect((await call("__proto__", "GET")).status).toBe(404);
    expect((await item("orders", "not-an-id", "GET", { cookie: admin })).status).toBe(404);
  }, 30_000);
});

describe("lists: pages, search and filters", () => {
  test("cursor pages cover every record once, newest first, with no gaps or repeats", async () => {
    for (const name of ["alpha", "bravo", "charlie", "delta", "echo"]) {
      await call("products", "POST", { cookie: admin, body: { name, price: 1 } });
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const query: string = `?limit=2${cursor ? `&cursor=${cursor}` : ""}`;
      const page = await call("products", "GET", { query });
      seen.push(...(page.json?.items as Json[]).map((product) => product.name));
      cursor = page.json?.nextCursor ?? null;
      pages += 1;
    } while (cursor && pages < 10);
    expect(seen).toEqual(["echo", "delta", "charlie", "bravo", "alpha"]);
    expect(pages).toBe(3);
  }, 60_000);

  test("limits and cursors are validated", async () => {
    expect((await call("products", "GET", { query: "?limit=0" })).json?.error.code).toBe("INVALID_LIMIT");
    expect((await call("products", "GET", { query: "?limit=101" })).status).toBe(400);
    expect((await call("products", "GET", { query: "?cursor=garbage" })).json?.error.code).toBe("INVALID_CURSOR");
  });

  test("search is case-insensitive and treats regex characters literally; filters only work on allowed fields", async () => {
    expect(((await call("products", "GET", { query: "?q=ALPH" })).json?.items as Json[]).map((product) => product.name)).toEqual(["alpha"]);
    expect(((await call("products", "GET", { query: "?q=.*" })).json?.items as Json[]).length).toBe(0);
    await call("orders", "POST", { cookie: alice, body: { item: "paid-thing", quantity: 3, status: "paid" } });
    const paid = await call("orders", "GET", { cookie: alice, query: "?filter[status]=paid&limit=50" });
    expect((paid.json?.items as Json[]).every((order) => order.status === "paid")).toBe(true);
    expect((paid.json?.items as Json[]).length).toBeGreaterThan(0);
    expect((await call("orders", "GET", { cookie: alice, query: "?filter[quantity]=3" })).json?.error.code).toBe("INVALID_FILTER");
  }, 60_000);
});

describe("hooks", () => {
  test("onRecordCreated, onRecordUpdated and onRecordDeleted receive the resource, id and user", async () => {
    const events: string[] = [];
    hooks.onRecordCreated = ({ resource, user }) => void events.push(`created:${resource}:${user.role}`);
    hooks.onRecordUpdated = ({ resource }) => void events.push(`updated:${resource}`);
    hooks.onRecordDeleted = ({ resource }) => void events.push(`deleted:${resource}`);
    const created = await call("products", "POST", { cookie: admin, body: { name: "Hooked", price: 2 } });
    const id = String(created.json?.item.id);
    await item("products", id, "PATCH", { cookie: admin, body: { price: 3 } });
    await item("products", id, "DELETE", { cookie: admin });
    expect(events).toEqual(["created:products:admin", "updated:products", "deleted:products"]);
    delete hooks.onRecordCreated;
    delete hooks.onRecordUpdated;
    delete hooks.onRecordDeleted;
  }, 30_000);
});

describe("settings schema", () => {
  const wrap = (resource: unknown) => CrudConfigSchema.safeParse({ resources: { things: resource } });

  test("accepts the test resources and an optional singular label", () => {
    expect(wrap({ ...products, singularLabel: "Product" }).success).toBe(true);
    expect(wrap({ ...products, singularLabel: "" }).success).toBe(false);
    expect(wrap(orders).success).toBe(true);
    expect(wrap(products).success).toBe(true);
  });

  test("rejects an owner rule without ownerField, search on a non-string, unknown column and reserved names", () => {
    expect(wrap({ ...products, access: { ...products.access, list: ["owner"] } }).success).toBe(false);
    expect(wrap({ ...products, searchFields: ["price"] }).success).toBe(false);
    expect(wrap({ ...products, listFields: ["missing"] }).success).toBe(false);
    expect(wrap({ ...products, fields: { ...products.fields, createdAt: { type: "Int", label: "x", required: false } } }).success).toBe(false);
    expect(wrap({ ...orders, ownerField: "item" }).success).toBe(false);
    expect(wrap({ ...products, fields: { name: { type: "Int", label: "n", required: true, maxLength: 5 } }, listFields: ["name"], searchFields: [] }).success).toBe(false);
  });

  test("findUnknownAccessEntries names roles rbac does not define", () => {
    const config = { resources: { things: { ...products, access: { ...products.access, delete: ["ghost"] } } } };
    expect(findUnknownAccessEntries(config, ["admin"])).toEqual(['things.access.delete: "ghost"']);
    expect(findUnknownAccessEntries({ resources: { things: products } }, ["admin"])).toEqual([]);
  });
});
