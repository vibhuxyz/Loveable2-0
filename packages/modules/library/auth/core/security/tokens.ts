import { createHash, randomBytes } from "node:crypto";
import { TOKEN_BYTES } from "../constants";

export function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
