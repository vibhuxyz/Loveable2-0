const MAX_ANSWER_CHARS = 200;
const MAX_NAME_CHARS = 24;
const MIN_NAME_STEM_CHARS = 8;

export interface SlotState {
  file: File | null;
  previewUrl: string | null;
  error: string | null;
}

export function clipName(name: string): string {
  if (name.length <= MAX_NAME_CHARS) return name;
  const extIndex = name.lastIndexOf(".");
  const ext = extIndex >= 0 ? name.slice(extIndex) : "";
  return `${name.slice(0, Math.max(MIN_NAME_STEM_CHARS, MAX_NAME_CHARS - ext.length - 1))}…${ext}`;
}

export function encodeImageAnswer(
  sections: readonly string[],
  slots: Readonly<Record<string, SlotState>>,
): string {
  const parts = sections.map((section) => {
    const file = slots[section]?.file;
    return `${section}: ${file ? clipName(file.name) : "generate"}`;
  });
  const joined = parts.join("; ");
  if (joined.length <= MAX_ANSWER_CHARS) return joined;
  const uploaded = sections.filter((section) => slots[section]?.file).length;
  return `${uploaded} uploaded, rest generate`;
}
