import type { AssetSlot } from "@repo/contracts";
import { createPlaceholderImage, searchStockImage, sharedUnsplashClient } from "@repo/media";
import { finalizeAsset } from "./finalize-asset";
import { photoSearchQuery } from "./social-fallback";
import { suggestUnsplashPhoto } from "./unsplash";

const STOCK_TIMEOUT_MS = 25_000;
const PLACEHOLDER_PROMPT = "Placeholder image: no matching photo was available";

export interface ResolveStockInput {
  readonly userId: string;
  readonly projectId: string;
  readonly sessionId: string;
  readonly assetRequestId: string;
  readonly slot: AssetSlot;
}

export type ResolveStockResult = Awaited<ReturnType<typeof finalizeAsset>>;

export async function resolveStock(input: ResolveStockInput): Promise<ResolveStockResult> {
  const suggested = await suggestUnsplashPhoto({
    projectId: input.projectId,
    sessionId: input.sessionId,
    assetRequestId: input.assetRequestId,
    slot: input.slot,
    client: sharedUnsplashClient(),
  });
  if (suggested) return suggested;

  const found = await searchStockImage({
    query: photoSearchQuery(input.slot),
    signal: AbortSignal.timeout(STOCK_TIMEOUT_MS),
  });

  const image = found.ok ? found.value : createPlaceholderImage(input.slot.aspectRatio);

  return finalizeAsset({
    userId: input.userId,
    projectId: input.projectId,
    sessionId: input.sessionId,
    assetRequestId: input.assetRequestId,
    slotId: input.slot.id,
    purpose: input.slot.purpose,
    altText: input.slot.altText,
    source: "SEARCHED",
    prompt: found.ok ? input.slot.suggestedPrompt : PLACEHOLDER_PROMPT,
    bytes: image.bytes,
    mimeType: image.mimeType,
  });
}
