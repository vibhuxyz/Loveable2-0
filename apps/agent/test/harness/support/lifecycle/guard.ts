import { afterAll, beforeAll } from "bun:test";
import { databaseLeaks, isTestDatabaseUrl, pingDatabase, prisma } from "@repo/db";
import { WORKSPACES_DIR } from "@repo/workspace";
import { isBrowserCheckEnabled } from "../../../../src/worker/browser-check-step";
import { heldLockKeys } from "../../../../src/worker/locks";
import { DATABASE_PING_TIMEOUT_MS, GUARD_TIMEOUT_MS } from "./constants";
import { descendantProcesses, leftoverTempDirs, leftoverWorkspaces } from "./process-leaks";

beforeAll(async () => {
  if (!isTestDatabaseUrl(process.env.DATABASE_URL ?? "")) throw new Error("The harness only runs against a *_test database. Start it with: bun run test:harness");
  if (!isBrowserCheckEnabled()) throw new Error("The harness checks real browser verification, but BROWSER_CHECK=false. Start it with: bun run test:harness");
  await pingDatabase(DATABASE_PING_TIMEOUT_MS);
}, GUARD_TIMEOUT_MS);

afterAll(async () => {
  const [processes, temps, workspaces, database] = await Promise.all([descendantProcesses(process.pid), leftoverTempDirs(), leftoverWorkspaces(process.env.APPWRIGHT_TEST_RUN_ID ? WORKSPACES_DIR : undefined), databaseLeaks()]);
  await prisma.$disconnect();
  const leaks = [
    ...heldLockKeys().map((key) => `workspace lock still held: ${key}`),
    ...processes.map((line) => `process still running: ${line}`),
    ...temps.map((name) => `temp directory left behind: ${name}`),
    ...workspaces.map((name) => `workspace left behind: ${name}`),
    ...database,
  ];
  if (leaks.length > 0) throw new Error(`The harness leaked resources:\n- ${leaks.join("\n- ")}`);
}, GUARD_TIMEOUT_MS);
