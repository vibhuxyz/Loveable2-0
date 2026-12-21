import { AssetSlotSchema, AUTO_PHOTO_TIMEOUT_MS } from "@repo/contracts";
import { prisma } from "@repo/db";
import { z } from "zod";

export const PhotoRequest = z.object({
  id: z.string(),
  sessionId: z.string(),
  createdAt: z.date(),
  slots: z.array(AssetSlotSchema),
  session: z.object({ projectId: z.string(), project: z.object({ userId: z.string() }) }),
});

export type PhotoRequest = z.infer<typeof PhotoRequest>;

export async function pendingRequests(active: readonly string[], capacity: number): Promise<unknown[]> {
  return prisma.assetRequest.findMany({
    where: {
      id: { notIn: [...active] },
      status: "PENDING",
      session: { status: "RUNNING" },
      createdAt: { gt: new Date(Date.now() - AUTO_PHOTO_TIMEOUT_MS) },
      slots: { array_contains: [{ autoFill: true, status: "PENDING" }] },
      NOT: { slots: { array_contains: [{ status: "GENERATING" }] } },
    },
    select: {
      id: true, sessionId: true, slots: true, createdAt: true,
      session: { select: { projectId: true, project: { select: { userId: true } } } },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: capacity,
  });
}
