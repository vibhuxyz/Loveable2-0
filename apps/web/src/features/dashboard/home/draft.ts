import { z } from "zod";
import { MAX_PROMPT_LENGTH, MODES } from "./ideas";

const KEY = "landing.build-draft";
const LIFETIME_MS = 15 * 60 * 1000;
const Draft = z.object({
  description: z.string().max(MAX_PROMPT_LENGTH),
  mode: z.string().max(32),
  expires: z.number(),
});

export function saveDraft(description: string, mode: string) {
  const expires = Date.now() + LIFETIME_MS;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ description, mode, expires }));
    return true;
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    return false;
  }
}

export function readDraft() {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw || raw.length > MAX_PROMPT_LENGTH * 6 + 256) return undefined;
    const parsed = Draft.safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.expires <= Date.now()) return undefined;
    const mode = MODES.find((item) => item.label === parsed.data.mode);
    if (!mode || mode.prefix.length + parsed.data.description.length > MAX_PROMPT_LENGTH) return undefined;
    return { mode, description: parsed.data.description };
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof DOMException) return undefined;
    throw error;
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
  }
}
