import Redis from "ioredis";

const DEFAULT_TIMEOUT_MS = 1500;

export async function pingRedis(
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<{ ok: boolean; latencyMs: number; error: string | null }> {
  const url = process.env.REDIS_URL;
  if (!url) {
    return { ok: false, latencyMs: 0, error: "REDIS_URL is not set" };
  }
  const startedAt = performance.now();
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: timeoutMs,
    lazyConnect: true,
  });
  try {
    await Promise.race([
      connectAndPing(client),
      timeout(timeoutMs),
    ]);
    return { ok: true, latencyMs: Math.round(performance.now() - startedAt), error: null };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - startedAt),
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    client.disconnect();
  }
}

async function connectAndPing(client: Redis): Promise<void> {
  await client.connect();
  await client.ping();
}

function timeout(timeoutMs: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error("timeout")), timeoutMs);
  });
}
