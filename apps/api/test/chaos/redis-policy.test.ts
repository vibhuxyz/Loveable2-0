import "../../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { rotateProjectIntegrationToken } from "@repo/db";
import { $ } from "bun";
import type { Server } from "node:http";
import { buildPublicApp, send } from "../tenancy/public-harness";
import { removeTenancyFixture, seedTenancyFixture, type TenancyFixture } from "../tenancy/seed";

const REDIS_CONTAINER = "appwright-redis-1";
const REDIS_WAIT_MS = 30_000;
const EMAIL_PATH = "/v1/integrations/email/send";

async function redisAnswers(): Promise<boolean> {
  const result = await $`docker exec ${REDIS_CONTAINER} redis-cli ping`.nothrow().quiet();
  return result.exitCode === 0 && result.stdout.toString().trim() === "PONG";
}

async function restoreRedis(): Promise<void> {
  await $`docker start ${REDIS_CONTAINER}`.nothrow().quiet();
  const deadline = Date.now() + REDIS_WAIT_MS;
  while (Date.now() < deadline && !(await redisAnswers())) await Bun.sleep(250);
}

describe.skipIf(!process.env.CHAOS)("redis outage policy at the API (documented behaviour, proven live)", () => {
  let server: Server;
  let baseUrl: string;
  let fixture: TenancyFixture;
  let gatewayToken: string;

  beforeAll(async () => {
    expect(process.env.DATABASE_URL).toContain("appwright_chaos");
    await restoreRedis();
    fixture = await seedTenancyFixture(Date.now());
    server = buildPublicApp().listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    gatewayToken = await rotateProjectIntegrationToken(fixture.ids.projectId, "development");
  });

  afterAll(async () => {
    server.close();
    await restoreRedis();
    await removeTenancyFixture(fixture);
  });

  it("control: with Redis up, the gateway passes its rate-limit check and reaches the integration lookup", async () => {
    const result = await send(baseUrl, { method: "POST", path: EMAIL_PATH, headers: { authorization: `Bearer ${gatewayToken}`, "idempotency-key": "chaos-control-1" }, body: { to: "a@example.com", subject: "s", text: "t" } });
    expect(result.status, result.body).not.toBe(503);
  });

  it("with Redis down: login still answers (fails open) and the integration gateway answers 503 (fails closed)", async () => {
    await $`docker stop ${REDIS_CONTAINER}`.quiet();
    try {
      const login = await send(baseUrl, { method: "POST", path: "/auth/login", body: { email: fixture.emails[0], password: "wrong-password-1" } });
      const gateway = await send(baseUrl, { method: "POST", path: EMAIL_PATH, headers: { authorization: `Bearer ${gatewayToken}`, "idempotency-key": "chaos-down-1" }, body: { to: "a@example.com", subject: "s", text: "t" } });
      expect(login.status, "login must still answer, not 500").toBe(401);
      expect(gateway.status, gateway.body).toBe(503);
      expect(gateway.body).toContain("RATE_LIMIT_UNAVAILABLE");
    } finally {
      await restoreRedis();
    }
  }, REDIS_WAIT_MS * 2);

  it("after Redis returns, the gateway recovers without a restart", async () => {
    const result = await send(baseUrl, { method: "POST", path: EMAIL_PATH, headers: { authorization: `Bearer ${gatewayToken}`, "idempotency-key": "chaos-after-1" }, body: { to: "a@example.com", subject: "s", text: "t" } });
    expect(result.status, result.body).not.toBe(503);
  });
});
