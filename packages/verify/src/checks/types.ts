export interface CommandInput {
  argv: readonly string[];
  cwd: string;
  timeoutMs: number;
  signal?: AbortSignal | undefined;
}

export type CommandResult =
  | { kind: "exited"; exitCode: number; output: string }
  | { kind: "timedOut"; timeoutMs: number; output: string }
  | { kind: "aborted" };

export interface LintOptions {
  paths?: readonly string[] | undefined;
  signal?: AbortSignal | undefined;
}
