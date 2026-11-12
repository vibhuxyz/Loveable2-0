import { env } from "@/env";
import { HttpError } from "./errors";

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(request.url).origin, new URL(env.NEXT_PUBLIC_SITE_URL).origin]);
  if (!origin || !allowed.has(origin)) {
    throw new HttpError(403, "CROSS_ORIGIN_REQUEST", "This request must come from this site");
  }
}
