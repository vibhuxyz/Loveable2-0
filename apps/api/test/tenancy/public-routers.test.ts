import "../../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { rotateProjectIntegrationToken, findIntegrationProjectScope, prisma } from "@repo/db";
import { createHmac, randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { buildPublicApp, send } from "./public-harness";
import { removeTenancyFixture, seedTenancyFixture, type TenancyFixture } from "./seed";

const NONE_ALG_TOKEN = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from('{"sub":"x"}').toString("base64url")}.`;
const FORGED_STATE = "user.project.1700000000000.nonce.deadbeef";
const STATE_TTL_PLUS_ONE_MS = 10 * 60 * 1000 + 1;
const UNUSED_DEV_PORT = 59_999;
const MAX_TOKEN_CHARS = 128;

function signState(payload: string): string {
  const key = process.env.SECRETS_ENCRYPTION_KEY ?? "";
  return createHmac("sha256", key).update(`vercel-oauth-state:${payload}`).digest("hex");
}

describe("public routers: each has its own gate and the gate holds", () => {
  let server: Server;
  let baseUrl: string;
  let fixture: TenancyFixture;
  let previewToken: string;
  let tokenA: string;
  let tokenB: string;
  let projectB: string;

  beforeAll(async () => {
    fixture = await seedTenancyFixture(Date.now());
    server = buildPublicApp().listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    previewToken = randomUUID();
    await prisma.session.update({ where: { id: fixture.ids.sessionId }, data: { previewToken, devPort: UNUSED_DEV_PORT } });
    const userB = await prisma.user.findFirstOrThrow({ where: { email: fixture.emails[1] ?? "" } });
    projectB = (await prisma.project.create({ data: { name: "B", templateId: "nextjs-fullstack", workspacePath: `/tmp/tenancy-b-${Date.now()}`, userId: userB.id } })).id;
    tokenA = await rotateProjectIntegrationToken(fixture.ids.projectId, "development");
    tokenB = await rotateProjectIntegrationToken(projectB, "development");
  });

  afterAll(async () => {
    server.close();
    await removeTenancyFixture(fixture);
  });

  describe("auth", () => {
    it("answers a wrong password and an unknown user identically", async () => {
      const known = await send(baseUrl, { method: "POST", path: "/auth/login", body: { email: fixture.emails[0], password: "wrong-password-1" } });
      const unknown = await send(baseUrl, { method: "POST", path: "/auth/login", body: { email: `nobody-${Date.now()}@example.com`, password: "wrong-password-1" } });
      expect([known.status, known.body]).toEqual([unknown.status, unknown.body]);
      expect(known.status).toBe(401);
    });

    it("rejects missing, garbage and alg=none tokens on every authenticated auth route", async () => {
      const routes = [["GET", "/auth/me"], ["GET", "/user/credits"], ["POST", "/user/credits/add"], ["POST", "/user/plan"]] as const;
      const headers: Record<string, string>[] = [{}, { authorization: "Bearer garbage" }, { authorization: `Bearer ${NONE_ALG_TOKEN}` }];
      const results = await Promise.all(routes.flatMap(([method, path]) => headers.map((h) => send(baseUrl, { method, path, headers: h, body: {} }))));
      expect(results.map((result) => result.status)).toEqual(results.map(() => 401));
    });

    it("returns only the caller's own identity", async () => {
      const own = await send(baseUrl, { method: "GET", path: "/auth/me", headers: { authorization: `Bearer ${fixture.tokenB}` } });
      expect(own.body).toContain(fixture.emails[1] ?? "missing");
      expect(own.body).not.toContain(fixture.emails[0] ?? "missing");
    });
  });

  describe("preview", () => {
    it("404s for an unknown, truncated or altered token", async () => {
      const paths = [`/preview/${randomUUID()}`, `/preview/${previewToken.slice(0, -1)}`, `/preview/${previewToken.toUpperCase()}x`, "/preview/"];
      const results = await Promise.all(paths.map((path) => send(baseUrl, { method: "GET", path })));
      expect(results.map((result) => result.status)).toEqual(paths.map(() => 404));
    });

    it("control: the real token is accepted (it is a capability, so it does not 404)", async () => {
      const result = await send(baseUrl, { method: "GET", path: `/preview/${previewToken}` });
      expect(result.status, result.body).not.toBe(404);
    });
  });

  describe("integration runtime", () => {
    const emailPath = "/v1/integrations/email/send";

    it("401s without a token, with garbage, and with an over-long token", async () => {
      const headers: Record<string, string>[] = [{}, { authorization: "Bearer garbage" }, { authorization: `Bearer ${"a".repeat(MAX_TOKEN_CHARS + 1)}` }];
      const results = await Promise.all(headers.map((h) => send(baseUrl, { method: "POST", path: emailPath, headers: h, body: {} })));
      expect(results.map((result) => result.status)).toEqual(headers.map(() => 401));
    });

    it("403s a browser call even with a valid token", async () => {
      const result = await send(baseUrl, { method: "POST", path: emailPath, headers: { authorization: `Bearer ${tokenA}`, origin: "https://evil.example" }, body: {} });
      expect(result.status).toBe(403);
    });

    it("scopes each token to its own project and environment only", async () => {
      const [scopeA, scopeB] = await Promise.all([findIntegrationProjectScope(tokenA), findIntegrationProjectScope(tokenB)]);
      expect(scopeA).toEqual({ projectId: fixture.ids.projectId, environment: "development" });
      expect(scopeB).toEqual({ projectId: projectB, environment: "development" });
    });

    it("rejects a token after it is rotated", async () => {
      const rotated = await rotateProjectIntegrationToken(fixture.ids.projectId, "development");
      const stale = await send(baseUrl, { method: "POST", path: emailPath, headers: { authorization: `Bearer ${tokenA}` }, body: {} });
      expect(stale.status).toBe(401);
      tokenA = rotated;
    });

    it("webhook: invalid headers 400, and a real project answers like a nonexistent one", async () => {
      const headers = { "x-razorpay-event-id": "evt_probe_1", "x-razorpay-signature": "a".repeat(64) };
      const invalid = await send(baseUrl, { method: "POST", path: `/v1/integrations/razorpay/webhooks/${fixture.ids.projectId}/development`, body: {} });
      const real = await send(baseUrl, { method: "POST", path: `/v1/integrations/razorpay/webhooks/${fixture.ids.projectId}/development`, headers, body: {} });
      const fake = await send(baseUrl, { method: "POST", path: `/v1/integrations/razorpay/webhooks/cmw_nonexistent/development`, headers, body: {} });
      expect(invalid.status).toBe(400);
      expect([real.status, real.body]).toEqual([fake.status, fake.body]);
    });
  });

  describe("vercel callback", () => {
    it("400s with no code, a forged state, a tampered state, and an expired state", async () => {
      const issuedAt = Date.now() - STATE_TTL_PLUS_ONE_MS;
      const expiredPayload = `${fixture.emails[0]}.${fixture.ids.projectId}.${issuedAt}.nonce`;
      const freshPayload = `victim.${fixture.ids.projectId}.${Date.now()}.nonce`;
      const tamperedState = `${freshPayload.replace("victim", "attacker")}.${signState(freshPayload)}`;
      const states = [FORGED_STATE, tamperedState, `${expiredPayload}.${signState(expiredPayload)}`];
      const noCode = await send(baseUrl, { method: "GET", path: "/vercel/callback?state=x" });
      const results = await Promise.all(states.map((state) => send(baseUrl, { method: "GET", path: `/vercel/callback?code=c&state=${encodeURIComponent(state)}` })));
      expect([noCode.status, ...results.map((result) => result.status)]).toEqual([400, 400, 400, 400]);
    });
  });
});
