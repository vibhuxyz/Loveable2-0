const REF_PATTERN = /^(\d{1,6})\.(\d{1,6})$/;

export type ParsedRef = { readonly ok: true; readonly generation: number } | { readonly ok: false };

export function formatRef(generation: number, index: number): string {
  return `${generation}.${index}`;
}

export function parseRef(ref: string): ParsedRef {
  const match = REF_PATTERN.exec(ref.trim().replace(/^\[|\]$/g, ""));
  const generation = match?.[1];
  return generation === undefined ? { ok: false } : { ok: true, generation: Number(generation) };
}

export function normalizeRef(ref: string): string {
  return ref.trim().replace(/^\[|\]$/g, "");
}
