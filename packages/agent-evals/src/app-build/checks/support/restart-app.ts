import { realpath } from "node:fs/promises";
import path from "node:path";
import type { ApiClient } from "../../api";
import { startApp } from "./start-app";

const STOP_TIMEOUT_MS = 30_000;
const STOP_POLL_MS = 500;
const NO_MATCH_EXIT_CODE = 1;

export type RestartResult = { readonly ok: true; readonly baseUrl: string } | { readonly ok: false; readonly reason: string };

async function run(argv: readonly string[]): Promise<{ readonly code: number; readonly stdout: string }> {
  const child = Bun.spawn([...argv], { stdout: "pipe", stderr: "ignore" });
  const [stdout, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  return { code, stdout };
}

async function listenerPids(port: number): Promise<number[]> {
  const result = await run(["lsof", "-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]);
  if (result.code === NO_MATCH_EXIT_CODE) return [];
  if (result.code !== 0) throw new Error(`Cannot list the processes listening on port ${port}`);
  return [...new Set(result.stdout.split("\n").filter((line) => /^\d+$/.test(line)).map(Number))].sort((left, right) => left - right);
}

async function cwdOf(pid: number): Promise<string | undefined> {
  const result = await run(["lsof", "-a", "-p", String(pid), "-d", "cwd", "-Fn"]);
  return result.stdout.split("\n").find((line) => line.startsWith("n"))?.slice(1);
}

function isMissingProcess(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ESRCH";
}

function terminate(pid: number): void {
  try {
    process.kill(pid, "SIGTERM");
  } catch (error) {
    if (!isMissingProcess(error)) throw error;
  }
}

async function waitUntilFree(port: number): Promise<boolean> {
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if ((await listenerPids(port)).length === 0) return true;
    await Bun.sleep(STOP_POLL_MS);
  }
  return false;
}

async function stopAppOnPort(port: number, workspaceDir: string): Promise<string | undefined> {
  const pids = await listenerPids(port);
  if (pids.length === 0) return `nothing is listening on port ${port}`;
  const root = await realpath(workspaceDir);
  const cwds = await Promise.all(pids.map(cwdOf));
  const foreign = pids.find((_, index) => !(cwds[index] ?? "").startsWith(`${root}${path.sep}`) && cwds[index] !== root);
  if (foreign !== undefined) return `process ${foreign} on port ${port} does not run inside the app workspace, so it was not stopped`;
  pids.forEach(terminate);
  return (await waitUntilFree(port)) ? undefined : `the app on port ${port} did not stop within ${STOP_TIMEOUT_MS} ms`;
}

export async function restartBuiltApp(input: { readonly client: ApiClient; readonly sessionId: string; readonly workspaceDir: string; readonly baseUrl: string }): Promise<RestartResult> {
  const stopFailure = await stopAppOnPort(Number(new URL(input.baseUrl).port), input.workspaceDir);
  if (stopFailure) return { ok: false, reason: stopFailure };
  const restarted = await startApp(input.client, input.sessionId);
  return restarted.kind === "ready" ? { ok: true, baseUrl: restarted.baseUrl } : { ok: false, reason: `the app did not serve again at ${restarted.baseUrl} after the restart` };
}
