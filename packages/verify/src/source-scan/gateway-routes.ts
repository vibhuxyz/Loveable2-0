import type { VerificationError } from "@repo/contracts";

const GATEWAY_PATH = /\/v1\/integrations\/[A-Za-z0-9/_-]+/g;

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

export function findUnknownGatewayRoutes(file: string, text: string, allowed: ReadonlySet<string>): VerificationError[] {
  const valid = [...allowed].sort().join(", ");
  return [...text.matchAll(GATEWAY_PATH)]
    .map((match) => ({ path: match[0].replace(/\/+$/, ""), index: match.index }))
    .filter((found) => !allowed.has(found.path))
    .map((found) => ({ file, line: lineOf(text, found.index), message: `${found.path} is not a Loveable2.0 gateway route. Valid routes: ${valid}. Build sign-in, sessions and data inside the app.` }));
}
