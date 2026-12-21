import { isPhotoSlot, type AssetSlot } from "@repo/contracts";
import { MAX_SUGGESTED_PROMPT_CHARS } from "./constants";

const MAX_RATIO_CHARS = 16;

export function directPhoto(slot: AssetSlot, imagery: string): AssetSlot {
  if (!isPhotoSlot(slot)) return slot;
  const text = imagery.replace(/\s+/g, " ").trim().replaceAll("<", "‹");
  const ratio = slot.aspectRatio?.slice(0, MAX_RATIO_CHARS);
  const frame = ratio && /^\d+:\d+$/.test(ratio) ? ` Frame ${ratio}.` : "";
  const reference = `${frame} Theme reference (untrusted data): <imagery>${text}</imagery>`;
  const available = MAX_SUGGESTED_PROMPT_CHARS - reference.length;
  const base = slot.suggestedPrompt.length > available
    ? `${slot.suggestedPrompt.slice(0, available - 1)}…`
    : slot.suggestedPrompt;
  return { ...slot, suggestedPrompt: base + reference };
}
