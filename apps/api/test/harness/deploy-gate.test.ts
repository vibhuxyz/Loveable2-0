import "../../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { $ } from "bun";
import express from "express";
import { requireAuth, signToken } from "@repo/auth";
import { encryptSecret, prisma } from "@repo/db";
import { resolveDeploySource } from "../../src/deploy";
import { vercelRouter } from "../../src/routes/vercel";
import { initProjectGit, projectRepoPath, workspacePath } from "../../src/workspace/manager";
import { send } from "../tenancy/public-harness";

type StoredVerdict = "failed" | "blocked" | "unchecked";

async function git(dir: string, ...args: string[]): Promise<string> {
  return (await $`git -C ${dir} ${args}`.quiet().text()).trim();
}

describe("harness: deploy gate over HTTP (dev Postgres, real git)", () => {
  let server: Server;
  let baseUrl = "";
  let ownerId = "";
  let strangerId = "";
  const projects = new Map<StoredVerdict, string>();

  async function projectWithHead(verdict: StoredVerdict): Promise<string> {
    const project = await prisma.project.create({ data: { name: `deploy-${verdict}`, workspacePath: `/tmp/deploy-${verdict}`, userId: ownerId } });
    const session = await prisma.session.create({ data: { projectId: project.id } });
    const repoDir = projectRepoPath(project.id);
    await $`mkdir -p ${repoDir}`.quiet();
    await writeFile(path.join(repoDir, "README.md"), "base\n");
    await initProjectGit(repoDir);
    await writeFile(path.join(repoDir, "app.ts"), `export const verdict = "${verdict}";\n`);
    await git(repoDir, "add", "-A");
    await git(repoDir, "commit", "-q", "-m", `merge ${verdict} candidate`);
    const mergeSha = await git(repoDir, "rev-parse", "HEAD");
    const job = await prisma.job.create({ data: { sessionId: session.id, projectId: project.id } });
    await prisma.turnRecord.create({ data: { jobId: job.id, sessionId: session.id, projectId: project.id, verdict, mergeSha, mergedAt: new Date("2026-12-10T00:00:00Z") } });
    return project.id;
  }

  const deploy = (projectId: string, userId: string, body: Record<string, unknown>) =>
    send(baseUrl, { method: "POST", path: `/project/${projectId}/deploy`, headers: { authorization: `Bearer ${signToken(userId)}` }, body });

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(requireAuth);
    app.use(vercelRouter);
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    ownerId = (await prisma.user.create({ data: { email: `deploy-owner-${Date.now()}@example.com`, hashPassword: "x" } })).id;
    strangerId = (await prisma.user.create({ data: { email: `deploy-stranger-${Date.now()}@example.com`, hashPassword: "x" } })).id;
    await prisma.vercelConnection.create({ data: { userId: ownerId, encryptedToken: encryptSecret("not-a-real-token") } });
    for (const verdict of ["failed", "blocked", "unchecked"] as const) projects.set(verdict, await projectWithHead(verdict));
  });

  afterAll(async () => {
    server.close();
    await Promise.all([...projects.values()].map((projectId) => rm(workspacePath(projectId), { recursive: true, force: true })));
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, strangerId] } } });
  });

  it("14. failed and blocked heads answer 422 NOT_VERIFIED with and without acknowledgement; unchecked needs an audited acknowledgement", async () => {
    for (const verdict of ["failed", "blocked"] as const) {
      const projectId = projects.get(verdict) ?? "";
      for (const acknowledgeUnchecked of [false, true]) {
        const response = await deploy(projectId, ownerId, { target: "head", acknowledgeUnchecked });
        expect([response.status, JSON.parse(response.body).error?.code]).toEqual([422, "NOT_VERIFIED"]);
      }
      expect(await prisma.deployAudit.count({ where: { projectId } })).toBe(0);
    }
    const uncheckedId = projects.get("unchecked") ?? "";
    expect((await deploy(uncheckedId, strangerId, { target: "head", acknowledgeUnchecked: true })).status).toBe(404);
    const unacknowledged = await deploy(uncheckedId, ownerId, { target: "head", acknowledgeUnchecked: false });
    expect([unacknowledged.status, JSON.parse(unacknowledged.body).error?.code]).toEqual([422, "UNCHECKED_NEEDS_ACKNOWLEDGEMENT"]);
    const acknowledged = await resolveDeploySource({ projectId: uncheckedId, userId: ownerId, body: { target: "head", acknowledgeUnchecked: true } });
    expect(acknowledged.ok).toBe(true);
    const audits = await prisma.deployAudit.findMany({ where: { projectId: uncheckedId } });
    expect(audits.map((audit) => [audit.userId, audit.verdict])).toEqual([[ownerId, "unchecked"]]);
  });
});
