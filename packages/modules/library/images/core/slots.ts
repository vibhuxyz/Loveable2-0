import config from "../config";
import type { ImagesConfig, SlotConfig } from "./schema";

export const imagesConfig: ImagesConfig = config;

export function slotOrThrow(name: string): SlotConfig {
  const slot = Object.hasOwn(imagesConfig.slots, name) ? imagesConfig.slots[name] : undefined;
  if (!slot) throw new Error(`There is no image slot named "${name}"`);
  return slot;
}
