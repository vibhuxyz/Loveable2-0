import { createHmac, timingSafeEqual } from "node:crypto";

const SIGNATURE_PATTERN = /^[a-f0-9]{64}$/i;

export function verifyWebhookSignature(secret: string, rawBody: string, signature: string): boolean {
  if (!SIGNATURE_PATTERN.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
