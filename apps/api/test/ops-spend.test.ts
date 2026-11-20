import "../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { CHARGE_PURPOSES } from "@repo/contracts";
import { grantCredits, prisma } from "@repo/db";
import type { Server } from "node:http";
import { signToken } from "@repo/auth";
import { OpsOverviewSchema } from "@repo/contracts";
import { buildSpendByPurpose } from "../src/ops/assemble/spend";
import { loadOpsRows } from "../src/ops/load";
import { buildAuthenticatedApp } from "./tenancy/harness";

describe("buildSpendByPurpose", () => {
  it("lists purposes in the fixed contract order whatever order the rows arrive in", () => {
    const rows = [
      { purpose: "theme", credits: 30, calls: 1 },
      { purpose: "chat", credits: 100, calls: 4 },
      { purpose: "planner", credits: 50, calls: 2 },
    ];
    const forward = buildSpendByPurpose(rows).map((row) => row.purpose);
    const reversed = buildSpendByPurpose([...rows].reverse()).map((row) => row.purpose);
    expect(forward).toEqual(["chat", "theme", "planner"]);
    expect(reversed).toEqual(forward);
    expect(forward.every((purpose) => purpose !== null && CHARGE_PURPOSES.includes(purpose))).toBe(true);
  });

  it("puts rows with no purpose last as one earlier group, adding unknown labels into it", () => {
    const result = buildSpendByPurpose([
      { purpose: null, credits: 10, calls: 1 },
      { purpose: "chat", credits: 5, calls: 1 },
      { purpose: "retired_label", credits: 7, calls: 2 },
    ]);
    expect(result).toEqual([
      { purpose: "chat", credits: 5, calls: 1 },
      { purpose: null, credits: 17, calls: 3 },
    ]);
  });

  it("omits purposes that were never charged", () => {
    expect(buildSpendByPurpose([])).toEqual([]);
  });
});

describe("loadOpsRows spend by purpose", () => {
  let userId: string;
  let otherUserId: string;

  beforeAll(async () => {
    const stamp = Date.now();
    userId = (await prisma.user.create({ data: { email: `ops-spend-${stamp}@example.com`, hashPassword: "x" } })).id;
    otherUserId = (await prisma.user.create({ data: { email: `ops-spend-other-${stamp}@example.com`, hashPassword: "x" } })).id;
    await grantCredits({ userId, kind: "opening_balance", credits: 1_000_000, idempotencyKey: `open-${userId}` });
    const entries = [
      { userId, purpose: "chat", credits: 400, key: "a" },
      { userId, purpose: "chat", credits: 100, key: "b" },
      { userId, purpose: "theme", credits: 25, key: "c" },
      { userId, purpose: null, credits: 9, key: "d" },
      { userId: otherUserId, purpose: "chat", credits: 999, key: "e" },
    ];
    for (const entry of entries) {
      await prisma.billingEntry.create({
        data: { kind: "usage", userId: entry.userId, purpose: entry.purpose, credits: entry.credits, idempotencyKey: `ops-${stamp}-${entry.key}` },
      });
    }
  });

  afterAll(async () => {
    await prisma.billingEntry.deleteMany({ where: { userId: { in: [userId, otherUserId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userId, otherUserId] } } });
  });

  it("sums this user's usage per purpose and ignores other users and grants", async () => {
    const loaded = await loadOpsRows(userId, new Date());
    const spend = buildSpendByPurpose(loaded.spendByPurpose);
    expect(spend).toEqual([
      { purpose: "chat", credits: 500, calls: 2 },
      { purpose: "theme", credits: 25, calls: 1 },
      { purpose: null, credits: 9, calls: 1 },
    ]);
  });

  it("the ops endpoint returns the same breakdown in its overview", async () => {
    const server: Server = buildAuthenticatedApp().listen(0);
    try {
      const port = (server.address() as { port: number }).port;
      const response = await fetch(`http://127.0.0.1:${port}/v1/ops`, { headers: { authorization: `Bearer ${signToken(userId)}` } });
      expect(response.status).toBe(200);
      const overview = OpsOverviewSchema.parse(await response.json());
      expect(overview.spendByPurpose.map((row) => row.purpose)).toEqual(["chat", "theme", null]);
    } finally {
      server.close();
    }
  });
});
