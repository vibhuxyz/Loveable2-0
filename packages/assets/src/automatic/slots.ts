import { IMAGE_CHOICE_AUTO, type AssetSlot, type ImageChoice } from "@repo/contracts";

export function preparePhotos(slots: readonly AssetSlot[], choice: ImageChoice): AssetSlot[] {
  return slots.map((slot) =>
    choice === IMAGE_CHOICE_AUTO && slot.status === "PENDING" ? { ...slot, autoFill: true } : slot,
  );
}

export function expirePhotos(slots: readonly AssetSlot[]): AssetSlot[] {
  return slots.map((slot) =>
    slot.autoFill && slot.status !== "RESOLVED" && slot.status !== "SKIPPED"
      ? { ...slot, status: "SKIPPED" }
      : slot,
  );
}
