export type FailureClass = "application" | "infrastructure" | "provisioning" | "provider";

const PROVIDER = /insufficient[_ ](?:credits|quota)|quota exceeded|overloaded_error|model (?:is )?(?:over|at) capacity|payment required/i;
const PROVISIONING =
  /MongoServerSelectionError|ECONNREFUSED[^\n]*:27017|bad auth|authentication failed|\b[A-Z][A-Z0-9_]*_(?:URI|URL|KEY|SECRET|TOKEN)\b[^\n]{0,40}\b(?:is )?(?:missing|not set|undefined|required)\b|\b(?:missing|not set|required) (?:env(?:ironment)? (?:variable|var) )?[A-Z][A-Z0-9_]*_(?:URI|URL|KEY|SECRET|TOKEN)\b/;
const INFRASTRUCTURE = /EADDRINUSE|ENOSPC|EMFILE|sandbox (?:is )?(?:unavailable|unreachable|timed out)|browser could not be launched|workspace-out-of-sync/i;

const ORDER: readonly (readonly [Exclude<FailureClass, "application">, RegExp])[] = [
  ["provider", PROVIDER],
  ["provisioning", PROVISIONING],
  ["infrastructure", INFRASTRUCTURE],
];

export interface Classified {
  readonly kind: FailureClass;
  readonly evidence?: string;
}

export function classifyFailure(texts: readonly string[]): Classified {
  for (const [kind, pattern] of ORDER) {
    const evidence = texts.map((text) => text.match(pattern)?.[0]).find((match) => match !== undefined);
    if (evidence !== undefined) return { kind, evidence };
  }
  return { kind: "application" };
}
