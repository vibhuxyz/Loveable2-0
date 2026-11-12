import { HttpError } from "@/modules/auth/core";
import { imagesConfig, slotOrThrow } from "./slots";
import type { SlotConfig } from "./schema";

export { imagesConfig };

export function slotOrBadRequest(name: string): SlotConfig {
  try {
    return slotOrThrow(name);
  } catch {
    throw new HttpError(400, "UNKNOWN_SLOT", `There is no image slot named "${name}"`);
  }
}
