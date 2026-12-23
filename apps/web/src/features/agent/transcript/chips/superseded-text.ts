const SUPERSEDED_PREVIEW_CHARS = 140;
const BLOCK_MARKERS = /^[ \t]*(?:#{1,6}|>|[-*+]|\d+\.)[ \t]+/gm;
const INLINE_MARKERS = /\*\*|__|`/g;

export function supersededText(text: string | null): string | null {
  if (!text) return text;
  const preview = text
    .replace(BLOCK_MARKERS, "")
    .replace(INLINE_MARKERS, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SUPERSEDED_PREVIEW_CHARS);
  return `${preview}… (draft: the checks below found issues, so this is being revised)`;
}
