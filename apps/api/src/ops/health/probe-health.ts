import type { OpsHealthProbe } from "@repo/contracts";
import { pingRedis } from "@repo/cache";
import { prisma } from "@repo/db";
import { AGENT_HEALTH_URL, HEALTH_TIMEOUT_MS } from "../constants";

export async function probeHealth(): Promise<OpsHealthProbe[]> {
  const [api, postgres, redis, agent] = await Promise.all([
    probeApi(),
    probePostgres(),
    probeRedis(),
    probeUrl("agent-worker", AGENT_HEALTH_URL),
  ]);
  return [api, postgres, redis, agent];
}

function probeApi(): OpsHealthProbe {
  return { name: "api", status: "ok", detail: "up", latencyMs: 0 };
}

async function probePostgres(): Promise<OpsHealthProbe> {
  const startedAt = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      name: "postgres",
      status: "ok",
      detail: "reachable",
      latencyMs: Math.round(performance.now() - startedAt),
    };
  } catch (error) {
    return {
      name: "postgres",
      status: "down",
      detail: error instanceof Error ? error.message : String(error),
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
}

async function probeRedis(): Promise<OpsHealthProbe> {
  const result = await pingRedis(HEALTH_TIMEOUT_MS);
  if (result.error === "REDIS_URL is not set") {
    return { name: "redis", status: "unconfigured", detail: result.error, latencyMs: null };
  }
  if (!result.ok) {
    return { name: "redis", status: "down", detail: result.error ?? "unreachable", latencyMs: result.latencyMs };
  }
  return { name: "redis", status: "ok", detail: "pong", latencyMs: result.latencyMs };
}

async function probeUrl(name: string, url: string): Promise<OpsHealthProbe> {
  const startedAt = performance.now();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    const latencyMs = Math.round(performance.now() - startedAt);
    if (!response.ok) {
      return { name, status: "down", detail: `HTTP ${response.status}`, latencyMs };
    }
    return { name, status: "ok", detail: "reachable", latencyMs };
  } catch (error) {
    return {
      name,
      status: "down",
      detail: error instanceof Error ? error.message : String(error),
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
}
