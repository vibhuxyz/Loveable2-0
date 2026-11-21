import { prisma } from "@repo/db";
import { signToken } from "@repo/auth";
import type { OwnerIds } from "./resolve-path";
import { PROBE_SLOT, removeSecondaryFiles, seedSecondaryResources } from "./seed-secondary";

const FUTURE_MS = 60 * 60 * 1000;

export interface TenancyFixture {
  readonly ids: OwnerIds;
  readonly tokenA: string;
  readonly tokenB: string;
  readonly emails: readonly string[];
}

export async function seedTenancyFixture(stamp: number): Promise<TenancyFixture> {
  const emailA = `tenancy-a-${stamp}@example.com`;
  const emailB = `tenancy-b-${stamp}@example.com`;
  const [userA, userB] = await Promise.all([
    prisma.user.create({ data: { email: emailA, hashPassword: "password123", plan: "PRO" } }),
    prisma.user.create({ data: { email: emailB, hashPassword: "password123", plan: "PRO" } }),
  ]);
  const project = await prisma.project.create({
    data: { name: "Tenancy A", templateId: "nextjs-fullstack", workspacePath: `/tmp/tenancy-${stamp}`, userId: userA.id },
  });
  const session = await prisma.session.create({ data: { projectId: project.id } });
  const blueprint = await prisma.blueprint.create({
    data: { sessionId: session.id, blueprintVersion: 1, intent: {}, stack: {}, entities: [], pages: [], features: [], theme: {} },
  });
  const [run, approval, assetRequest, agentQuestion, integrationRequest] = await Promise.all([
    prisma.run.create({ data: { sessionId: session.id, blueprintVersion: 1, trigger: "INITIAL", budgetCredits: 1_000_000 } }),
    prisma.approval.create({ data: { sessionId: session.id, toolName: "bash", args: {} } }),
    prisma.assetRequest.create({ data: { sessionId: session.id, blueprintId: blueprint.id, slots: [PROBE_SLOT] } }),
    prisma.agentQuestion.create({ data: { sessionId: session.id, questions: [], expiresAt: new Date(Date.now() + FUTURE_MS) } }),
    prisma.integrationRequest.create({
      data: { sessionId: session.id, projectId: project.id, provider: "razorpay", reason: "probe", expiresAt: new Date(Date.now() + FUTURE_MS) },
    }),
  ]);
  const secondary = await seedSecondaryResources({ projectId: project.id, sessionId: session.id, blueprintId: blueprint.id });
  return {
    ids: {
      ...secondary,
      projectId: project.id,
      sessionId: session.id,
      runId: run.id,
      blueprintId: blueprint.id,
      approvalId: approval.id,
      assetRequestId: assetRequest.id,
      agentQuestionId: agentQuestion.id,
      integrationRequestId: integrationRequest.id,
    },
    tokenA: signToken(userA.id),
    tokenB: signToken(userB.id),
    emails: [emailA, emailB],
  };
}

export async function removeTenancyFixture(fixture: TenancyFixture): Promise<void> {
  removeSecondaryFiles(fixture.ids.projectId, fixture.ids.sessionId);
  const users = await prisma.user.findMany({ where: { email: { in: [...fixture.emails] } }, select: { id: true } });
  const userIds = users.map((user) => user.id);
  await prisma.project.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}
