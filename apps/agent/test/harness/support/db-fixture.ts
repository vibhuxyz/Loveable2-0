import { randomUUID } from "node:crypto";
import { enqueueJob, prisma, startTurnRecord, type JobFenceRef } from "@repo/db";

const MAX_PROJECT_ID_CHARS = 30;
const RANDOM_SUFFIX_CHARS = 6;

export interface DbFixture {
  readonly userId: string;
  readonly projectId: string;
  readonly sessionId: string;
  cleanup(): Promise<void>;
}

export function uniqueStamp(label: string): string {
  return `harness-${label}-${process.env.APPWRIGHT_TEST_RUN_ID ?? "local"}-${Date.now().toString(36)}`;
}

function projectIdFor(stamp: string): string {
  const suffix = randomUUID().replaceAll("-", "").slice(0, RANDOM_SUFFIX_CHARS);
  const label = stamp.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return `h${label.slice(0, MAX_PROJECT_ID_CHARS - 1 - RANDOM_SUFFIX_CHARS)}${suffix}`;
}

async function createRows(userId: string, stamp: string): Promise<{ projectId: string; sessionId: string }> {
  const projectId = projectIdFor(stamp);
  await prisma.project.create({ data: { id: projectId, name: stamp, workspacePath: projectId, userId } });
  const sessionId = (await prisma.session.create({ data: { projectId } })).id;
  await prisma.message.create({ data: { sessionId, seq: 0, role: "assistant", type: "text", content: "harness" } });
  return { projectId, sessionId };
}

export async function createDbFixture(stamp: string): Promise<DbFixture> {
  const user = await prisma.user.create({ data: { email: `${stamp}@example.com`, hashPassword: "x" } });
  const cleanup = async () => void (await prisma.user.delete({ where: { id: user.id } }));
  try {
    return { userId: user.id, ...(await createRows(user.id, stamp)), cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

export async function createFencedTurn(fixture: DbFixture, baseSha: string): Promise<JobFenceRef> {
  const job = await enqueueJob({ sessionId: fixture.sessionId, projectId: fixture.projectId });
  await startTurnRecord({ jobId: job.id, sessionId: fixture.sessionId, projectId: fixture.projectId, baseSha });
  return { jobId: job.id, fencingToken: job.fencingToken };
}
