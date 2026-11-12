import { RateLimitModel, connectDb } from "../db";
import { HttpError } from "../http";

export interface RateLimitRule {
  readonly limit: number;
  readonly windowMs: number;
}

const MS_PER_SECOND = 1000;

async function openWindow(key: string, windowMs: number, nowMs: number): Promise<void> {
  await RateLimitModel.findOneAndUpdate(
    { key },
    { $set: { count: 1, expiresAt: new Date(nowMs + windowMs) } },
    { upsert: true },
  );
}

export async function enforceRateLimit(key: string, rule: RateLimitRule): Promise<void> {
  await connectDb();
  const nowMs = Date.now();
  const active = await RateLimitModel.findOneAndUpdate({ key, expiresAt: { $gt: new Date(nowMs) } }, { $inc: { count: 1 } }, { returnDocument: "after" });
  if (!active) return openWindow(key, rule.windowMs, nowMs);
  if (active.count <= rule.limit) return;
  const retryAfterSeconds = Math.max(1, Math.ceil((active.expiresAt.getTime() - nowMs) / MS_PER_SECOND));
  throw new HttpError(429, "RATE_LIMITED", "Too many attempts. Try again later.", { retryAfterSeconds }, { "Retry-After": String(retryAfterSeconds) });
}
