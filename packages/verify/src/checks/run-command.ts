import type { CommandInput, CommandResult } from "./types";

export async function runCommand(input: CommandInput): Promise<CommandResult> {
  const { argv, cwd, timeoutMs, signal } = input;
  if (signal?.aborted) return { kind: "aborted" };
  const startedAt = performance.now();
  const proc = Bun.spawn([...argv], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    timeout: timeoutMs,
    ...(signal ? { signal } : {}),
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (signal?.aborted) return { kind: "aborted" };
  const output = [stdout, stderr].filter((part) => part.length > 0).join("\n");
  const isKilledByTimeout = proc.signalCode !== null && performance.now() - startedAt >= timeoutMs;
  if (isKilledByTimeout) return { kind: "timedOut", timeoutMs, output };
  return { kind: "exited", exitCode, output };
}
