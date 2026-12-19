import "../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import express from "express";
import { requireAuth, signToken } from "@repo/auth";
import { prisma } from "@repo/db";
import { domainRecords, domainStatus } from "../src/hosting";
import { hostingRouter } from "../src/routes/hosting";
import { PLATFORM_CONFIG } from "../src/vercel";
import { send } from "./tenancy/public-harness";

const CONFIG = {
  misconfigured: false,
  recommendedCNAME: [{ rank: 2, value: "other.vercel-dns.com." }, { rank: 1, value: "cname.vercel-dns.com." }],
  recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
};

describe("domain DNS records and status", () => {
  it("asks for a CNAME on a subdomain and an A record on the apex", () => {
    expect(domainRecords({ name: "shop.example.com", apexName: "example.com", verified: true }, CONFIG)).toEqual([
      { type: "CNAME", name: "shop", value: "cname.vercel-dns.com.", purpose: "routing" },
    ]);
    expect(domainRecords({ name: "example.com", apexName: "example.com", verified: true }, CONFIG)).toEqual([
      { type: "A", name: "@", value: "76.76.21.21", purpose: "routing" },
    ]);
  });

  it("adds the TXT challenge while the domain is unverified", () => {
    const domain = { name: "shop.example.com", apexName: "example.com", verified: false, verification: [{ type: "TXT", domain: "_vercel.example.com", value: "vc-domain-verify=x" }] };
    expect(domainRecords(domain, CONFIG).at(-1)).toEqual({ type: "TXT", name: "_vercel", value: "vc-domain-verify=x", purpose: "verification" });
    expect(domainStatus(domain, CONFIG)).toBe("PENDING_VERIFICATION");
  });

  it("is active only when verified and DNS points at Vercel", () => {
    const domain = { name: "shop.example.com", apexName: "example.com", verified: true };
    expect(domainStatus(domain, { ...CONFIG, misconfigured: true })).toBe("PENDING_DNS");
    expect(domainStatus(domain, null)).toBe("PENDING_DNS");
    expect(domainStatus(domain, CONFIG)).toBe("ACTIVE");
  });
});

describe("domain routes refuse before calling Vercel (test Postgres)", () => {
  let server: Server | undefined;
  let baseUrl = "";
  let ownerId = "";
  let strangerId = "";
  const ids = { byo: "", undeployed: "", deployed: "" };

  const add = (projectId: string, userId: string, hostname: unknown) =>
    send(baseUrl, { method: "POST", path: `/v1/projects/${projectId}/domains`, headers: { authorization: `Bearer ${signToken(userId)}` }, body: { hostname } });
  const code = (response: { body: string }) => JSON.parse(response.body).error?.code;

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(requireAuth);
    app.use(hostingRouter);
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    ownerId = (await prisma.user.create({ data: { email: `domains-owner-${Date.now()}@example.com`, hashPassword: "x" } })).id;
    strangerId = (await prisma.user.create({ data: { email: `domains-stranger-${Date.now()}@example.com`, hashPassword: "x" } })).id;
    const create = (data: { hostingMode?: "BYO"; vercelProjectId?: string }) =>
      prisma.project.create({ data: { name: "domains", workspacePath: "/tmp/domains", userId: ownerId, ...data } }).then((p) => p.id);
    ids.byo = await create({ hostingMode: "BYO", vercelProjectId: "prj_byo" });
    ids.undeployed = await create({});
    ids.deployed = await create({ vercelProjectId: `prj_domains_${Date.now()}` });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, strangerId] } } });
  });

  it("validates the hostname and hides other users' projects", async () => {
    expect(code(await add(ids.deployed, ownerId, "not a domain"))).toBe("INVALID_HOSTNAME");
    expect(code(await add(ids.deployed, ownerId, 42))).toBe("INVALID_BODY");
    expect((await add(ids.deployed, strangerId, "shop.example.com")).status).toBe(404);
  });

  it("sends BYO projects to Vercel and asks for a first deploy", async () => {
    expect(code(await add(ids.byo, ownerId, "shop.example.com"))).toBe("BYO_DOMAINS");
    expect(code(await add(ids.undeployed, ownerId, "shop.example.com"))).toBe("NOT_DEPLOYED");
  });

  it("enforces the plan's domain limit once hosting is configured", async () => {
    const response = await add(ids.deployed, ownerId, "shop.example.com");
    expect(code(response)).toBe(PLATFORM_CONFIG ? "DOMAIN_LIMIT_REACHED" : "PLATFORM_NOT_CONFIGURED");
  });

  it("returns the hosting summary for the owner only", async () => {
    const headers = { authorization: `Bearer ${signToken(ownerId)}` };
    const mine = await send(baseUrl, { method: "GET", path: `/v1/projects/${ids.deployed}/hosting`, headers });
    expect(JSON.parse(mine.body)).toMatchObject({ mode: "PLATFORM", state: "ACTIVE", plan: "FREE", isDeployed: true, pageViews: 0, sitesUsed: 1 });
    const theirs = await send(baseUrl, { method: "GET", path: `/v1/projects/${ids.deployed}/hosting`, headers: { authorization: `Bearer ${signToken(strangerId)}` } });
    expect(theirs.status).toBe(404);
  });
});
