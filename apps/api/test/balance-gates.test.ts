import "../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { signToken } from "@repo/auth";
import { MIN_RUNNABLE_USD, usdToCredits } from "@repo/contracts";
import { prisma } from "@repo/db";
import { buildAuthenticatedApp } from "./tenancy/harness";
import { send } from "./tenancy/public-harness";

const OUT_OF_CREDITS_STATUS = 402;
const JUST_BELOW_MINIMUM_CREDITS = usdToCredits(MIN_RUNNABLE_USD) - 1;

describe("a balance under the runnable minimum is refused before any model call", () => {
  let server: Server;
  let baseUrl: string;
  let userId: string;
  let sessionId: string;
  let authorization: string;

  beforeAll(async () => {
    server = buildAuthenticatedApp().listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const user = await prisma.user.create({ data: { email: `gate-${Date.now()}@example.com`, hashPassword: "x", credits: JUST_BELOW_MINIMUM_CREDITS } });
    userId = user.id;
    const project = await prisma.project.create({ data: { name: "gate", workspacePath: `gate-${Date.now()}`, userId } });
    sessionId = (await prisma.session.create({ data: { projectId: project.id } })).id;
    authorization = `Bearer ${signToken(userId)}`;
  });

  afterAll(async () => {
    server.close();
    await prisma.user.delete({ where: { id: userId } });
  });

  const gatedRoutes = [
    { name: "prompt enhancer", path: () => "/prompt/enhance" },
    { name: "intake questions and reply", path: () => "/conversation/questions" },
    { name: "theme options", path: () => "/v1/theme-options" },
    { name: "plan preview", path: () => `/v1/sessions/${sessionId}/plan-previews` },
  ];

  for (const route of gatedRoutes) {
    it(`${route.name} answers 402 OUT_OF_CREDITS`, async () => {
      const response = await send(baseUrl, { method: "POST", path: route.path(), headers: { authorization }, body: { prompt: "a bakery site" } });
      expect(response.status).toBe(OUT_OF_CREDITS_STATUS);
      expect(response.body).toContain("OUT_OF_CREDITS");
    });
  }
});
