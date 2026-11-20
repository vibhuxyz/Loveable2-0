import "../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { signToken } from "@repo/auth";
import { ledgerBalance, prisma } from "@repo/db";
import { buildPublicApp, send } from "./tenancy/public-harness";

const CREDITS_PER_USD = 1_000_000;

describe("credit routes", () => {
  let server: Server;
  let baseUrl: string;
  let userId: string;
  let authorization: string;

  beforeAll(async () => {
    server = buildPublicApp().listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const user = await prisma.user.create({ data: { email: `cr-${Date.now()}@example.com`, hashPassword: "x", credits: 0 } });
    userId = user.id;
    authorization = `Bearer ${signToken(userId)}`;
  });

  afterAll(async () => {
    server.close();
    await prisma.billingEntry.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } });
  });

  async function topUp(amount: number, key: string) {
    return send(baseUrl, { method: "POST", path: "/user/credits/add", headers: { authorization, "idempotency-key": key }, body: { amount } });
  }

  it("a double-clicked top-up with the same key adds the money once", async () => {
    const [first, second] = await Promise.all([topUp(5 * CREDITS_PER_USD, "k1"), topUp(5 * CREDITS_PER_USD, "k1")]);
    expect([first.status, second.status]).toEqual([200, 200]);
    const balance = await send(baseUrl, { method: "GET", path: "/user/credits", headers: { authorization } });
    expect(JSON.parse(balance.body).credits).toBe(5 * CREDITS_PER_USD);
  });

  it("a top-up beyond the old 32-bit limit works and a top-up above the cap is refused with a reason", async () => {
    const large = await topUp(2_500 * CREDITS_PER_USD, "k2");
    expect(large.status).toBe(200);
    const tooLarge = await topUp(10_001 * CREDITS_PER_USD, "k3");
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body).toContain("cannot exceed");
  });

  it("every top-up is a ledger row and the ledger matches the balance", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const ledger = await ledgerBalance(userId);
    expect(ledger.balanceCredits).toBe(Number(user.credits));
  });

  it("a plan upgrade is a ledger row too", async () => {
    const response = await send(baseUrl, { method: "POST", path: "/user/plan", headers: { authorization, "idempotency-key": "p1" }, body: { plan: "PRO", creditsUsd: 50 } });
    expect(response.status).toBe(200);
    const rows = await prisma.billingEntry.count({ where: { userId, kind: "plan_grant" } });
    expect(rows).toBe(1);
    const ledger = await ledgerBalance(userId);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(ledger.balanceCredits).toBe(Number(user.credits));
  });

  it("retrying a plan upgrade with the same key returns the same result, not a 500", async () => {
    const send1 = () => send(baseUrl, { method: "POST", path: "/user/plan", headers: { authorization, "idempotency-key": "p1" }, body: { plan: "PRO", creditsUsd: 50 } });
    const [first, second] = [await send1(), await send1()];
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await prisma.billingEntry.count({ where: { userId, kind: "plan_grant" } })).toBe(1);
  });
});
