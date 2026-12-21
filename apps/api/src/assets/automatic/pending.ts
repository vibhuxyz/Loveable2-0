import type { AssetSlot } from "@repo/contracts";

export function pendingPhotos(slots: readonly AssetSlot[]): AssetSlot[] {
  if (slots.some((slot) => slot.status === "GENERATING" || slot.status === "UPLOADING")) return [];
  return slots.filter((slot) => slot.autoFill && slot.status === "PENDING");
}
