import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ensureAuthSecret } from "../src/auth-secret";
import { resolveProjectRuntimeEnvVars } from "../src/lib/environment-registry";
import { prisma } from "../src/lib/prisma";

describe("ensureAuthSecret", () => {
  let userId = "";
  let projectId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `auth-secret-${Date.now()}@example.com`, hashPassword: "x" } });
    userId = user.id;
    projectId = (await prisma.project.create({ data: { name: "AuthSecret", workspacePath: "/tmp/auth-secret", userId } })).id;
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } });
  });

  it("creates one stable secret per environment and never rotates it", async () => {
    const created = await Promise.all([ensureAuthSecret(projectId), ensureAuthSecret(projectId)]);
    expect([...created[0], ...created[1]].sort()).toEqual(["development", "preview", "production"]);
    const first = await resolveProjectRuntimeEnvVars({ projectId, environment: "development" });
    expect(await ensureAuthSecret(projectId)).toEqual([]);
    const second = await resolveProjectRuntimeEnvVars({ projectId, environment: "development" });
    expect(first.AUTH_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(second.AUTH_SECRET).toBe(first.AUTH_SECRET);
    const production = await resolveProjectRuntimeEnvVars({ projectId, environment: "production" });
    expect(production.AUTH_SECRET).not.toBe(first.AUTH_SECRET);
  });

  it("keeps a secret the user already set for all environments", async () => {
    const other = (await prisma.project.create({ data: { name: "AuthSecret2", workspacePath: "/tmp/auth-secret-2", userId } })).id;
    await prisma.projectEnvironmentVariable.create({ data: { projectId: other, environment: "all", key: "AUTH_SECRET", value: "user-chosen-value" } });
    expect(await ensureAuthSecret(other)).toEqual([]);
  });
});
