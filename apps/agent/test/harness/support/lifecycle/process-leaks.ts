import { readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { HARNESS_TEMP_PREFIX } from "./constants";

const MAX_PROCESS_DEPTH = 6;

async function childrenOf(pid: number): Promise<number[]> {
  const child = Bun.spawn(["pgrep", "-P", String(pid)], { stdout: "pipe", stderr: "ignore" });
  const [stdout] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  return stdout.split("\n").filter((line) => line.trim().length > 0).map(Number);
}

async function commandOf(pid: number): Promise<string> {
  const child = Bun.spawn(["ps", "-o", "command=", "-p", String(pid)], { stdout: "pipe", stderr: "ignore" });
  const [stdout] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  return stdout.trim();
}

export async function descendantProcesses(rootPid: number): Promise<string[]> {
  const found: number[] = [];
  let frontier = [rootPid];
  for (let depth = 0; depth < MAX_PROCESS_DEPTH && frontier.length > 0; depth += 1) {
    const next = (await Promise.all(frontier.map(childrenOf))).flat();
    found.push(...next);
    frontier = next;
  }
  const commands = await Promise.all(found.map(async (pid) => `${pid} ${await commandOf(pid)}`));
  return commands.filter((line) => !/\b(pgrep|ps)\b/.test(line)).sort();
}

export async function leftoverTempDirs(): Promise<string[]> {
  return (await readdir(tmpdir())).filter((name) => name.startsWith(HARNESS_TEMP_PREFIX)).sort();
}

export async function leftoverWorkspaces(workspaceRoot: string | undefined): Promise<string[]> {
  if (!workspaceRoot) return [];
  const entries = await readdir(workspaceRoot).catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
    throw error;
  });
  return entries.sort();
}
