import { AssetSlotSchema } from "@repo/contracts";
import { prisma, type Prisma } from "@repo/db";
import { z } from "zod";
import { serializeAssetRequest } from "../serialize";
import { expirePhotos } from "./slots";

const Slots = z.array(AssetSlotSchema);

export async function closeAutomaticRequest(assetRequestId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AssetRequest" WHERE id = ${assetRequestId} FOR UPDATE`;
    const row = await tx.assetRequest.findUnique({ where: { id: assetRequestId } });
    if (!row || row.status === "RESOLVED") return undefined;
    const slots = expirePhotos(Slots.parse(row.slots));
    if (slots.some((slot) => slot.status !== "RESOLVED" && slot.status !== "SKIPPED")) return undefined;
    const closed = await tx.assetRequest.update({
      where: { id: assetRequestId },
      data: { slots: slots as Prisma.InputJsonValue, status: "RESOLVED", resolvedAt: new Date() },
    });
    return serializeAssetRequest(closed);
  });
}
