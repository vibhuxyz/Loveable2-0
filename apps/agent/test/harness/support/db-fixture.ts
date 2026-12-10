import { enqueueJob, prisma, startTurnRecord, type JobFenceRef } from "@repo/db";

export interface DbFixture {
  readonly userId: string;
  readonly projectId: string;
  readonly sessionId: string;
  cleanup(): Promise<void>;
}

export async function createDbFixture(stamp: string): Promise<DbFixture> {
  const user = await prisma.user.create({ data: { email: `${stamp}@example.com`, hashPassword: "x" } });
  const projectId = `h${stamp.replace(/[^a-z0-9]/gi, "").toLowerCase()}`;
  await prisma.project.create({ data: { id: projectId, name: stamp, workspacePath: projectId, userId: user.id } });
  const sessionId = (await prisma.session.create({ data: { projectId } })).id;
  await prisma.message.create({ data: { sessionId, seq: 0, role: "assistant", type: "text", content: "harness" } });
  return { userId: user.id, projectId, sessionId, cleanup: async () => void (await prisma.user.delete({ where: { id: user.id } })) };
}

export async function createFencedTurn(fixture: DbFixture, baseSha: string): Promise<JobFenceRef> {
  const job = await enqueueJob({ sessionId: fixture.sessionId, projectId: fixture.projectId });
  await startTurnRecord({ jobId: job.id, sessionId: fixture.sessionId, projectId: fixture.projectId, baseSha });
  return { jobId: job.id, fencingToken: job.fencingToken };
}
