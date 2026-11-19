import type { Field } from "./module-config";

const SAMPLE_INT_FALLBACK = 5;
const SAMPLE_STRING_FALLBACK_LENGTH = 30;

function sampleValue(name: string, field: Field, stamp: string): unknown {
  switch (field.type) {
    case "String": {
      if (field.options?.[0]) return field.options[0];
      return `${field.label} ${stamp}`.slice(0, Math.min(field.maxLength ?? SAMPLE_STRING_FALLBACK_LENGTH, SAMPLE_STRING_FALLBACK_LENGTH));
    }
    case "Int":
      return Math.min(Math.max(field.min ?? SAMPLE_INT_FALLBACK, SAMPLE_INT_FALLBACK), field.max ?? Number.MAX_SAFE_INTEGER);
    case "Boolean":
      return true;
    case "DateTime":
      return new Date(0).toISOString();
    default: {
      const exhaustive: never = field.type;
      throw new Error(`Unhandled field type for ${name}: ${String(exhaustive)}`);
    }
  }
}

export function sampleRecord(fields: Readonly<Record<string, Field>>, stamp: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, sampleValue(name, field, stamp)]));
}
