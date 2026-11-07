import { $ } from "bun";
import { waitUntil } from "./harness";

const REDIS_CONTAINER = "appwright-redis-1";
const PING_TIMEOUT_MS = 30_000;

export async function stopRedis(): Promise<void> {
  await $`docker stop ${REDIS_CONTAINER}`.quiet();
}

async function isRedisAnswering(): Promise<boolean> {
  const result = await $`docker exec ${REDIS_CONTAINER} redis-cli ping`.nothrow().quiet();
  return result.exitCode === 0 && result.stdout.toString().trim() === "PONG";
}

export async function startRedis(): Promise<void> {
  await $`docker start ${REDIS_CONTAINER}`.nothrow().quiet();
  await waitUntil(isRedisAnswering, PING_TIMEOUT_MS, "redis to answer PING");
}
