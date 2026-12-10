import { afterAll, beforeAll } from "bun:test";
import { readdir } from "node:fs/promises";
import { databaseLeaks, isTestDatabaseUrl, pingDatabase, prisma } from "@repo/db";
import { WORKSPACES_DIR } from "@repo/workspace";
import { DATABASE_PING_TIMEOUT_MS, GUARD_TIMEOUT_MS } from "./constants";

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function leftoverWorkspaces(): Promise<string[]> {
  if (!process.env.APPWRIGHT_TEST_RUN_ID) return [];
  const entries = await readdir(WORKSPACES_DIR).catch((error: unknown) => {
    if (isNotFound(error)) return [];
    throw error;
  });
  return entries.sort();
}

beforeAll(async () => {
  if (!isTestDatabaseUrl(process.env.DATABASE_URL ?? "")) throw new Error("The harness only runs against a *_test database. Start it with: bun run test:harness");
  await pingDatabase(DATABASE_PING_TIMEOUT_MS);
}, GUARD_TIMEOUT_MS);

afterAll(async () => {
  const [workspaces, database] = await Promise.all([leftoverWorkspaces(), databaseLeaks()]);
  await prisma.$disconnect();
  const leaks = [...workspaces.map((name) => `workspace left behind: ${name}`), ...database];
  if (leaks.length > 0) throw new Error(`The harness leaked resources:\n- ${leaks.join("\n- ")}`);
}, GUARD_TIMEOUT_MS);
