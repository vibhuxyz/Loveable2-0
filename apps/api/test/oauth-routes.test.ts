import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import express from "express";
import { oauthRouter } from "../src/routes/oauth";

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use(oauthRouter);
  server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const address = server.address();
  baseUrl = typeof address === "object" && address ? `http://127.0.0.1:${address.port}` : "";
});

afterAll(() => {
  server.close();
});

describe("oauth routes", () => {
  it("lists configured providers", async () => {
    const response = await fetch(`${baseUrl}/auth/oauth/providers`);
    const body = (await response.json()) as { providers: unknown };
    expect(response.status).toBe(200);
    expect(Array.isArray(body.providers)).toBe(true);
  });

  it("returns 404 for an unknown provider", async () => {
    const response = await fetch(`${baseUrl}/auth/oauth/myspace/start`, { redirect: "manual" });
    expect(response.status).toBe(404);
  });

  it("sends a failed callback back to the app with an error code", async () => {
    const response = await fetch(`${baseUrl}/auth/oauth/google/callback?error=access_denied`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("#oauth_error=PROVIDER_DENIED");
  });

  it("rejects a callback whose state was not issued to this browser", async () => {
    const response = await fetch(`${baseUrl}/auth/oauth/github/callback?code=abc&state=forged`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toMatch(/#oauth_error=(INVALID_STATE|PROVIDER_NOT_CONFIGURED)/);
  });

  it("rejects an exchange without a code", async () => {
    const response = await fetch(`${baseUrl}/auth/oauth/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(response.status).toBe(400);
  });

  it("rejects an unknown login code", async () => {
    const response = await fetch(`${baseUrl}/auth/oauth/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "never-issued" }),
    });
    expect(response.status).toBe(401);
  });
});
