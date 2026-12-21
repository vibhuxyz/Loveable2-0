import { prisma } from "@repo/db";

export async function sessionModelOf(sessionId: string, userId: string): Promise<string | undefined> {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, project: { userId } },
    select: { model: true },
  });
  return session?.model;
}
