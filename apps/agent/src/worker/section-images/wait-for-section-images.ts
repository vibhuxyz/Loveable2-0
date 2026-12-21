import { closeAutomaticRequest, loadImageReply, waitUntilAssetRequestResolved } from "@repo/assets";
import { publishChannel, sessionChannel } from "@repo/cache";
import {
  AUTO_PHOTO_TIMEOUT_MS,
  formatQuestionReplyContent,
  imageQuestionSet,
  type AssetRequestResponse,
  type AssetSlot,
} from "@repo/contracts";
import { publishStatus, type PersistFields } from "../persist";

const IMAGE_REQUEST_INTRO =
  "Choose an image for each section: upload your own, generate one, or decide for me and I will pick a matching photo for that section and this business.";
const AUTO_IMAGES_STATUS = "Picking a matching photo for each section…";

function pendingSlots(slots: readonly AssetSlot[]): AssetSlot[] {
  return slots.filter((slot) => slot.status !== "RESOLVED" && slot.status !== "SKIPPED");
}

async function announceImages(input: {
  sessionId: string;
  slots: readonly AssetSlot[];
  persist: (fields: PersistFields) => Promise<unknown>;
  isAutoChoice: boolean;
}): Promise<void> {
  const { sessionId, slots, persist } = input;
  if (input.isAutoChoice) {
    publishStatus(sessionId, "RUNNING", AUTO_IMAGES_STATUS);
  } else {
    await persist({
      role: "assistant",
      type: "text",
      content: IMAGE_REQUEST_INTRO,
      data: { questionSet: imageQuestionSet(IMAGE_REQUEST_INTRO, pendingSlots(slots)) },
    });
    publishStatus(sessionId, "RUNNING", "Waiting for section images…");
  }
}

export async function waitForSectionImages(input: {
  sessionId: string;
  assetRequest: AssetRequestResponse | null;
  signal: AbortSignal;
  persist: (fields: PersistFields) => Promise<unknown>;
  isAutoChoice: boolean;
}): Promise<"resolved" | "cancelled"> {
  const { sessionId, assetRequest, signal, persist } = input;
  if (!assetRequest || assetRequest.status === "RESOLVED") return "resolved";
  await announceImages({ sessionId, slots: assetRequest.slots, persist, isAutoChoice: input.isAutoChoice });
  const timeout = input.isAutoChoice ? AbortSignal.timeout(AUTO_PHOTO_TIMEOUT_MS) : undefined;
  try {
    await waitUntilAssetRequestResolved(assetRequest.id, timeout ? AbortSignal.any([signal, timeout]) : signal);
  } catch (error) {
    if (input.isAutoChoice && (signal.aborted || timeout?.aborted)) {
      const closed = await closeAutomaticRequest(assetRequest.id);
      if (closed) await publishChannel(sessionChannel(sessionId), { kind: "assetRequest", assetRequest: closed });
    }
    if (signal.aborted) return "cancelled";
    if (timeout?.aborted) {
      await persist({ role: "assistant", type: "text", content: "Photo search timed out. Continuing with placeholders for missing images." });
      return "resolved";
    }
    throw new Error(`Waiting for section images failed for asset request ${assetRequest.id}`, { cause: error });
  }
  if (input.isAutoChoice) return "resolved";
  const reply = await loadImageReply(assetRequest.id);
  if (reply) {
    await persist({ role: "user", type: "text", content: formatQuestionReplyContent(reply), data: { questionReply: reply } });
  }
  return "resolved";
}
