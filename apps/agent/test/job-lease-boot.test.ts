import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, rmSync } from "node:fs";
import { prisma, renewJobLease, StaleLeaseError } from "@repo/db";
import { LocalSandboxProvider } from "@repo/sandbox";
import { sessionWorktreePath, WORKSPACES_DIR } from "@repo/workspace";
import { $ } from "bun";
import { executeAgentJob } from "../src/worker";
import { HEARTBEAT_MS } from "../src/worker/agent-job/constants";

const testId = `lease-boot-${Date.now()}`;
const projectId = `proj-${testId}`;
const LEASE_MS = 30_000;

class SlowFailingProvider extends LocalSandboxProvider {
  override async create(): Promise<never> {
    await Bun.sleep(HEARTBEAT_MS + 500);
    throw new Error("boot failed");
  }
}

async function createRunningJob(userId: string) {
  const project = await prisma.project.create({ data: { id: projectId, name: testId, workspacePath: projectId, userId } });
  const session = await prisma.session.create({ data: { projectId: project.id } });
  const worktreeDir = sessionWorktreePath(projectId, session.id);
  mkdirSync(worktreeDir, { recursive: true });
  await $`git -C ${worktreeDir} init -q`;
  await $`git -C ${worktreeDir} -c user.email=test@example.com -c user.name=test commit -q --allow-empty -m initial`;
  return prisma.job.create({ data: { sessionId: session.id, projectId, status: "RUNNING" } });
}

describe("job lease while the sandbox boots", () => {
  let userId = "";

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } });
    rmSync(`${WORKSPACES_DIR}/${projectId}`, { recursive: true, force: true });
  });

  it("is renewed during a slow boot and cannot be renewed once the job has ended", async () => {
    const user = await prisma.user.create({ data: { email: `${testId}@example.com`, hashPassword: "test-hash", credits: 100_000 } });
    userId = user.id;
    const job = await createRunningJob(userId);
    let renewals = 0;

    await executeAgentJob(job, new SlowFailingProvider(), async () => {
      renewals += 1;
    });
    await prisma.job.update({ where: { id: job.id }, data: { status: "FAILED", workerId: testId } });

    expect(renewals).toBeGreaterThan(0);
    await expect(renewJobLease(job.id, testId, job.fencingToken, LEASE_MS)).rejects.toBeInstanceOf(StaleLeaseError);
  }, 20_000);
});
