import type { ExecArgv } from "./types";

const SNAPSHOT_COMMAND_TIMEOUT_MS = 60_000;

export function execInDir(dir: string): ExecArgv {
  return async (argv) => {
    const proc = Bun.spawn(argv, { cwd: dir, stdout: "pipe", stderr: "pipe" });
    const timer = setTimeout(() => proc.kill(), SNAPSHOT_COMMAND_TIMEOUT_MS);
    try {
      const [stdout, stderr, exitCode] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
      return { stdout, stderr, exitCode };
    } finally {
      clearTimeout(timer);
    }
  };
}

export function execViaRuntime(runtime: { exec(argv: string[], opts: { timeoutMs: number }): Promise<{ stdout: string; stderr: string; exitCode: number }> }): ExecArgv {
  return (argv) => runtime.exec(argv, { timeoutMs: SNAPSHOT_COMMAND_TIMEOUT_MS });
}
