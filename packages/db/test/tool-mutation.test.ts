import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { beginMutation, pendingMutations, purgeExpiredMutations, settleMutation } from "../src/tool-mutation";
import { prisma } from "../src/lib/prisma";

const DAY_MS = 86_400_000;

describe("tool mutation journal", () => {
  let userId = "";
  let sessionId = "";
  const start = (key: string) => ({ mutationKey: key, sessionId, path: "src/a.ts", preVersion: "absent", postSha256: "f".repeat(64), content: "secret body" });

  beforeAll(async () => {
    userId = (await prisma.user.create({ data: { email: `journal-${Date.now()}@example.com`, hashPassword: "x" } })).id;
    const projectId = (await prisma.project.create({ data: { name: "Journal", workspacePath: "/tmp/journal", userId } })).id;
    sessionId = (await prisma.session.create({ data: { projectId } })).id;
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } });
  });

  it("stores pending content encrypted and returns it for recovery", async () => {
    const key = `k-${Date.now()}-a`;
    expect(await beginMutation(start(key))).toEqual({ kind: "started" });
    const row = await prisma.toolMutation.findUniqueOrThrow({ where: { mutationKey: key } });
    expect(row.pendingContentEncrypted).not.toContain("secret body");
    expect((await pendingMutations(sessionId)).find((pending) => pending.mutationKey === key)?.content).toBe("secret body");
  });

  it("reports an existing key instead of starting twice, and clears content once settled", async () => {
    const key = `k-${Date.now()}-b`;
    await beginMutation(start(key));
    expect((await beginMutation(start(key))).kind).toBe("exists");
    await settleMutation(key, "applied");
    const row = await prisma.toolMutation.findUniqueOrThrow({ where: { mutationKey: key } });
    expect(row.status).toBe("applied");
    expect(row.pendingContentEncrypted).toBeNull();
  });

  it("restarts an abandoned key and purges rows past the retention window", async () => {
    const key = `k-${Date.now()}-c`;
    await beginMutation(start(key));
    await settleMutation(key, "abandoned");
    expect(await beginMutation(start(key))).toEqual({ kind: "started" });
    await prisma.toolMutation.update({ where: { mutationKey: key }, data: { createdAt: new Date(Date.now() - 30 * DAY_MS) } });
    expect(await purgeExpiredMutations(new Date())).toBeGreaterThanOrEqual(1);
    expect(await prisma.toolMutation.findUnique({ where: { mutationKey: key } })).toBeNull();
  });
});
