export type ParsedDrainBody = { ok: true; entries: unknown[] } | { ok: false; message: string };

const LINE_BREAK = /\r?\n/;

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    if (error instanceof SyntaxError) return { ok: false };
    throw error;
  }
}

function parseNdjson(text: string): ParsedDrainBody {
  const entries: unknown[] = [];
  const lines = text.split(LINE_BREAK).filter((line) => line.trim().length > 0);
  for (const [index, line] of lines.entries()) {
    const parsed = parseJson(line);
    if (!parsed.ok) return { ok: false, message: `Drain body line ${index + 1} is not valid JSON` };
    entries.push(parsed.value);
  }
  return { ok: true, entries };
}

export function parseDrainBody(text: string): ParsedDrainBody {
  const whole = parseJson(text);
  if (!whole.ok) return parseNdjson(text);
  if (Array.isArray(whole.value)) return { ok: true, entries: whole.value };
  return { ok: true, entries: [whole.value] };
}
