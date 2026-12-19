import "../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { prisma } from "@repo/db";
import { billingPeriodAt, ingestDrain, projectHosting } from "../src/hosting";

const NOW = new Date("2026-12-15T12:00:00Z");
const VERCEL_ID = `prj_usage_${Date.now()}`;

function drainBody(ids: readonly string[]): Buffer {
  const entries = ids.map((id) => ({
    id,
    projectId: VERCEL_ID,
    timestamp: NOW.getTime(),
    source: "static",
    environment: "production",
    requestId: id,
    proxy: { timestamp: NOW.getTime(), method: "GET", path: "/", statusCode: 200, userAgent: ["Mozilla/5.0"] },
  }));
  return Buffer.from(JSON.stringify(entries));
}

describe("usage drain ingest (test Postgres)", () => {
  let userId = "";
  let projectId = "";

  beforeAll(async () => {
    userId = (await prisma.user.create({ data: { email: `usage-${Date.now()}@example.com`, hashPassword: "x" } })).id;
    projectId = (await prisma.project.create({ data: { name: "usage", workspacePath: "/tmp/usage", userId, vercelProjectId: VERCEL_ID } })).id;
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } });
  });

  it("adds page views across batches and ignores a redelivered batch", async () => {
    const first = drainBody(["r1", "r2"]);
    expect(await ingestDrain(first)).toEqual({ ok: true, pageViews: 2, isDuplicate: false });
    expect(await ingestDrain(first)).toEqual({ ok: true, pageViews: 0, isDuplicate: true });
    expect(await ingestDrain(drainBody(["r3"]))).toEqual({ ok: true, pageViews: 1, isDuplicate: false });

    const hosting = await projectHosting(projectId, userId, NOW);
    expect(hosting?.pageViews).toBe(3);
    expect(hosting?.mode).toBe("PLATFORM");
    expect(hosting?.period.start).toBe(billingPeriodAt(NOW).start.toISOString());
  });

  it("hides another user's project", async () => {
    expect(await projectHosting(projectId, "someone-else", NOW)).toBeNull();
  });
});
