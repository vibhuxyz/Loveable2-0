import type { AssetPurpose, AssetRequestResponse, Blueprint } from "@repo/contracts";
import { AssetPurpose as AssetPurposeSchema, UnsplashAttribution } from "@repo/contracts";
import { prisma, type Prisma } from "@repo/db";
import { detectAssetSlots } from "@repo/media";
import { preparePhotos } from "./automatic";
import { reusablePurposesIn, resolveReusableSlots, type ReusableAsset } from "./resolve-reusable-slots";
import { serializeAssetRequest } from "./serialize";

export function reusableAssetWhere(
  projectId: string,
  sessionId: string,
  purposes: readonly AssetPurpose[],
): Prisma.ProjectAssetWhereInput {
  return { projectId, sessionId, purpose: { in: [...purposes] } };
}

async function loadReusableAssets(
  projectId: string,
  sessionId: string,
  purposes: readonly AssetPurpose[],
): Promise<ReusableAsset[]> {
  if (purposes.length === 0) return [];

  const rows = await prisma.projectAsset.findMany({
    where: reusableAssetWhere(projectId, sessionId, purposes),
    orderBy: { createdAt: "asc" },
    select: { purpose: true, id: true, localPath: true, altText: true, attribution: true },
  });

  const assets: ReusableAsset[] = [];
  for (const row of rows) {
    const parsed = AssetPurposeSchema.safeParse(row.purpose);
    if (!parsed.success) continue;
    const attribution = UnsplashAttribution.safeParse(row.attribution);
    assets.push({
      id: row.id,
      localPath: row.localPath,
      purpose: parsed.data,
      altText: row.altText,
      ...(attribution.success ? { attribution: attribution.data } : {}),
    });
  }
  return assets;
}

export async function createAssetRequest(
  input: { sessionId: string; projectId: string; blueprintId: string; blueprint: Blueprint; isAutoChoice: boolean },
): Promise<AssetRequestResponse | null> {
  const { sessionId, projectId, blueprintId, blueprint } = input;
  const detected = detectAssetSlots(blueprint);
  if (detected.length === 0) return null;

  const reusable = await loadReusableAssets(projectId, sessionId, reusablePurposesIn(detected));
  const slots = preparePhotos(resolveReusableSlots(detected, reusable), input.isAutoChoice ? "auto" : "manual");
  const allResolved = slots.every((slot) => slot.status === "RESOLVED" || slot.status === "SKIPPED");

  const row = await prisma.assetRequest.create({
    data: {
      sessionId,
      blueprintId,
      slots: slots as Prisma.InputJsonValue,
      status: allResolved ? "RESOLVED" : "PENDING",
      resolvedAt: allResolved ? new Date() : null,
    },
  });

  return serializeAssetRequest(row);
}
