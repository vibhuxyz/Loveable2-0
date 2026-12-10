import path from "node:path";
import { config } from "dotenv";
import { formatReports, runWithTestDatabase } from "./run-with-test-db";

config({ path: path.resolve(import.meta.dir, "../../../../.env") });

const argv = process.argv.slice(2);
if (argv.length === 0) throw new Error("Usage: bun packages/db/scripts/test-db/with-test-db.ts <command> [args...]");
const reports = await runWithTestDatabase([{ label: argv.join(" "), cwd: process.cwd(), argv }]);
process.stdout.write(`${formatReports(reports)}\n`);
process.exitCode = reports.every((report) => report.exitCode === 0) ? 0 : 1;
