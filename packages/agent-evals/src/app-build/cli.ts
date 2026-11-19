import path from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "@repo/db";
import { DEFAULT_API_URL } from "./api";
import { MAX_APPS_PER_RUN, RESULTS_SUBDIR } from "./constants";
import { describeBuildOutcome } from "./progress";
import { runApp } from "./run-app";
import { recheckRun } from "./run-recheck";
import { APP_SPECS } from "./specs";
import { writeResult } from "./write-result";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const RESULTS_ROOT = path.join(REPO_ROOT, "packages/agent-evals/results", RESULTS_SUBDIR);

function flag(name: string): string | undefined {
  const arg = process.argv.find((entry) => entry.startsWith(`--${name}=`));
  return arg?.slice(name.length + 3);
}

function chosenSpecs() {
  const wanted = flag("apps")?.split(",").filter(Boolean) ?? APP_SPECS.map((spec) => spec.id);
  const unknown = wanted.filter((id) => !APP_SPECS.some((spec) => spec.id === id));
  if (unknown.length > 0) throw new Error(`Unknown app: ${unknown.join(", ")}`);
  if (wanted.length > MAX_APPS_PER_RUN) throw new Error(`At most ${MAX_APPS_PER_RUN} apps per run`);
  return APP_SPECS.filter((spec) => wanted.includes(spec.id));
}

function log(line: string): void {
  process.stdout.write(`[${new Date().toISOString().slice(11, 19)}] ${line}\n`);
}

const recheckRunId = flag("recheck");
if (recheckRunId) {
  const outcomes = await recheckRun({ resultsRoot: RESULTS_ROOT, runId: recheckRunId, apiUrl: flag("api") ?? DEFAULT_API_URL, onProgress: log });
  log(`working ${outcomes.filter((outcome) => outcome.isWorking).length} of ${outcomes.length}`);
  await prisma.$disconnect();
  if (outcomes.some((outcome) => !outcome.isWorking)) process.exitCode = 1;
} else if (!process.argv.includes("--confirm-spend")) {
  process.stdout.write("Usage: bun run eval:app --confirm-spend [--apps=shop,crm,booking] [--api=http://localhost:3002] [--run-id=x]\n       bun run eval:app --recheck=<run-id>   (re-run the feature checks on an already built run; spends nothing)\nSpends provider money and needs the API and agent worker running with APPWRITE_MODULE_BUILD=1.\n");
} else {
  const runId = flag("run-id") ?? new Date().toISOString().replaceAll(/[:.]/g, "-").toLowerCase();
  const apiUrl = flag("api") ?? DEFAULT_API_URL;
  const results = [];
  for (const spec of chosenSpecs()) {
    const result = await runApp({ spec, apiUrl, runId, onProgress: log });
    log(`${spec.id}: build ${describeBuildOutcome(result.build)}`);
    log(`${spec.id}: wrote ${await writeResult(RESULTS_ROOT, runId, result)} (built: ${result.isBuilt}, working: ${result.isWorking})`);
    for (const check of result.checks) log(`${spec.id}:   [${check.status}] ${check.name} - ${check.detail}`);
    results.push(result);
  }
  log(`built ${results.filter((result) => result.isBuilt).length} of ${results.length}, working ${results.filter((result) => result.isWorking).length} of ${results.length}`);
  await prisma.$disconnect();
  if (results.some((result) => !result.isWorking)) process.exitCode = 1;
}
