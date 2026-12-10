import path from "node:path";
import { config } from "dotenv";
import { formatReports, runWithTestDatabase } from "./run-with-test-db";

const REPO_ROOT = path.resolve(import.meta.dir, "../../../..");
const HARNESS_ARGV = ["bun", "test", "--preload", "./test/harness/support/lifecycle/guard.ts", "test/harness"] as const;
const HARNESS_ENV = { BROWSER_CHECK: "true" } as const;

config({ path: path.join(REPO_ROOT, ".env") });

const reports = await runWithTestDatabase([
  { label: "apps/agent harness", cwd: path.join(REPO_ROOT, "apps/agent"), argv: HARNESS_ARGV, env: HARNESS_ENV },
  { label: "apps/api harness", cwd: path.join(REPO_ROOT, "apps/api"), argv: HARNESS_ARGV },
]);
process.stdout.write(`${formatReports(reports)}\n`);
process.exitCode = reports.length === 2 && reports.every((report) => report.exitCode === 0) ? 0 : 1;
