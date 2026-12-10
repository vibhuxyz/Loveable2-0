const API_LITERAL = /["'`](\/api\/[^"'`\s?#]*)/g;
const TEMPLATE_PART = /\$\{[^}]*\}/g;
const TRAILING_SLASH = /\/+$/;
const PARAM_SEGMENT = "[param]";

export function apiPathsIn(source: string): string[] {
  const paths = [...source.matchAll(API_LITERAL)].map((match) => (match[1] ?? "").replace(TEMPLATE_PART, PARAM_SEGMENT).replace(TRAILING_SLASH, ""));
  return [...new Set(paths.filter((path) => path.length > 0))].sort();
}

function segmentsMatch(called: string, declared: string): boolean {
  if (declared.startsWith("[")) return true;
  return called !== PARAM_SEGMENT && called === declared;
}

export function pathMatches(called: string, declared: string): boolean {
  const calledSegments = called.split("/");
  const declaredSegments = declared.split("/");
  if (calledSegments.length !== declaredSegments.length) return false;
  return calledSegments.every((segment, index) => segmentsMatch(segment, declaredSegments[index] ?? ""));
}

export function isUnderPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}
