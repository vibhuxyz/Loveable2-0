import { prisma } from "../lib/prisma";
import { HARNESS_RUNNER_LOCK_KEY } from "../test-database";

export async function pingDatabase(timeoutMs: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`The test database did not answer within ${timeoutMs} ms. If Postgres runs in OrbStack or Docker, check that its VM is awake (docker ps).`)), timeoutMs);
  });
  try {
    await Promise.race([prisma.$queryRaw`SELECT 1`, expired]);
  } finally {
    clearTimeout(timer);
  }
}

export async function databaseLeaks(): Promise<string[]> {
  const [idle, locks] = await Promise.all([
    prisma.$queryRaw<{ count: bigint }[]>`SELECT count(*) AS count FROM pg_stat_activity WHERE datname = current_database() AND state = 'idle in transaction' AND pid <> pg_backend_pid()`,
    prisma.$queryRaw<{ count: bigint }[]>`SELECT count(*) AS count FROM pg_locks WHERE locktype = 'advisory' AND granted AND NOT (classid = 0 AND objid::bigint = ${HARNESS_RUNNER_LOCK_KEY} AND objsubid = 1)`,
  ]);
  const idleCount = Number(idle[0]?.count ?? 0);
  const lockCount = Number(locks[0]?.count ?? 0);
  return [
    ...(idleCount > 0 ? [`${idleCount} database session(s) left idle in a transaction`] : []),
    ...(lockCount > 0 ? [`${lockCount} advisory lock(s) still held`] : []),
  ];
}
