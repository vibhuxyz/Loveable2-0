import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { SQL } from "bun";
import { HARNESS_RUNNER_LOCK_KEY, resolveTestDatabaseUrl } from "../../src/test-database";

const PEAK_RSS = /(\d+)\s+maximum resident set size/;
const MAX_CAPTURED_STDERR_CHARS = 8_192;
const IS_MAC = process.platform === "darwin";

export interface TestCommand {
  readonly label: string;
  readonly cwd: string;
  readonly argv: readonly string[];
  readonly env?: Readonly<Record<string, string>>;
}

export interface CommandReport {
  readonly label: string;
  readonly exitCode: number;
  readonly durationMs: number;
  readonly peakRssBytes: number | undefined;
}

async function teeStderr(stream: ReadableStream<Uint8Array>): Promise<string> {
  const decoder = new TextDecoder();
  let tail = "";
  for await (const chunk of stream) {
    process.stderr.write(chunk);
    tail = (tail + decoder.decode(chunk, { stream: true })).slice(-MAX_CAPTURED_STDERR_CHARS);
  }
  return tail;
}

async function runCommand(command: TestCommand, env: Record<string, string | undefined>): Promise<CommandReport> {
  const argv = IS_MAC ? ["caffeinate", "-i", "/usr/bin/time", "-l", ...command.argv] : [...command.argv];
  const started = performance.now();
  const child = Bun.spawn(argv, { cwd: command.cwd, env: { ...env, ...command.env }, stdout: "inherit", stderr: "pipe" });
  const [stderrTail, exitCode] = await Promise.all([teeStderr(child.stderr), child.exited]);
  const peak = PEAK_RSS.exec(stderrTail)?.[1];
  return { label: command.label, exitCode, durationMs: Math.round(performance.now() - started), peakRssBytes: peak ? Number(peak) : undefined };
}

async function runLocked(commands: readonly TestCommand[], env: Record<string, string | undefined>): Promise<CommandReport[]> {
  const reports: CommandReport[] = [];
  for (const command of commands) {
    const report = await runCommand(command, env);
    reports.push(report);
    if (report.exitCode !== 0) break;
  }
  return reports;
}

export async function runWithTestDatabase(commands: readonly TestCommand[]): Promise<CommandReport[]> {
  const resolved = resolveTestDatabaseUrl(process.env);
  if (!resolved.ok) throw new Error(resolved.reason);
  const runId = `${Date.now().toString(36)}-${process.pid}`;
  const workspaceRoot = path.join(tmpdir(), "appwright-test-workspaces", runId);
  const sql = new SQL(resolved.url);
  const reserved = await sql.reserve();
  try {
    const [lock] = await reserved`SELECT pg_try_advisory_lock(${HARNESS_RUNNER_LOCK_KEY}) AS locked`;
    if (!lock?.locked) throw new Error(`Another test run holds the runner lock on ${resolved.name}. Wait for it to finish.`);
    const env = { ...process.env, DATABASE_URL: resolved.url, WORKSPACE_ROOT: workspaceRoot, APPWRIGHT_TEST_RUN_ID: runId };
    const reports = await runLocked(commands, env);
    if (reports.every((report) => report.exitCode === 0)) await rm(workspaceRoot, { recursive: true, force: true });
    else process.stderr.write(`kept the run's workspaces for inspection: ${workspaceRoot}\n`);
    return reports;
  } finally {
    await reserved`SELECT pg_advisory_unlock(${HARNESS_RUNNER_LOCK_KEY})`;
    reserved.release();
    await sql.close();
  }
}

export function formatReports(reports: readonly CommandReport[]): string {
  return reports
    .map((report) => `${report.label}: exit ${report.exitCode}, ${(report.durationMs / 1000).toFixed(1)} s, peak RSS ${report.peakRssBytes === undefined ? "not measured" : `${Math.round(report.peakRssBytes / 1_048_576)} MiB`}`)
    .join("\n");
}
