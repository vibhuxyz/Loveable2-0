import { setTimeout as sleep } from "node:timers/promises";
import { prisma } from "@repo/db";

const DEFAULT_POLL_MS = 1_000;

export async function waitUntilAssetRequestResolved(
  assetRequestId: string,
  signal: AbortSignal,
  pollMs = DEFAULT_POLL_MS,
): Promise<void> {
  while (!signal.aborted) {
    const row = await prisma.assetRequest.findUnique({
      where: { id: assetRequestId },
      select: { status: true },
    });
    if (!row || row.status === "RESOLVED") return;
    await sleep(pollMs, undefined, { signal });
  }
  throw signal.reason instanceof Error ? signal.reason : new Error("aborted");
}
