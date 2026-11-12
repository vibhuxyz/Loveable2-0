import { imagesConfig } from "./slots";
import type { ImageType, SlotConfig } from "./schema";

export interface UploaderDescriptor {
  readonly slots: readonly { name: string; aspectRatio: SlotConfig["aspectRatio"] }[];
  readonly maxBytes: number;
  readonly allowedTypes: readonly ImageType[];
}

export function describeUploader(): UploaderDescriptor {
  return {
    slots: Object.entries(imagesConfig.slots).map(([name, slot]) => ({ name, aspectRatio: slot.aspectRatio })),
    maxBytes: imagesConfig.upload.maxBytes,
    allowedTypes: imagesConfig.upload.allowedTypes,
  };
}
