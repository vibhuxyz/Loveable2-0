const REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?/g, "<time>"],
  [/\b\d{4}-\d{2}-\d{2}\b/g, "<date>"],
  [/\b\d{1,2}:\d{2}:\d{2}(?:\.\d+)?\b/g, "<time>"],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<uuid>"],
  [/((?:request|req|trace|correlation)[-_ ]?id["'=: ]+)[\w-]+/gi, "$1<id>"],
  [/(?:\/private)?\/(?:tmp|var\/folders)\/[^\s'"`)]+/g, "<tmp-path>"],
  [/(?<=[./_-])[\w-]{6,}(?=\.(?:js|mjs|css|map)\b)/g, "<chunk>"],
  [/\b[0-9a-f]{24}\b/gi, "<object-id>"],
  [/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{8,}\b/gi, "<hex>"],
  [/((?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):)\d{2,5}\b/g, "$1<port>"],
  [/\b\d+(?:\.\d+)?\s?(?:ms|s|sec|seconds|min)\b/g, "<duration>"],
  [/\b\d{8,}\b/g, "<number>"],
];

export function normalizeDynamic(text: string): string {
  return REPLACEMENTS.reduce((normalized, [pattern, replacement]) => normalized.replace(pattern, replacement), text);
}
