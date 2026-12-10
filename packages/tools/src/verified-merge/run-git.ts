import { $ } from "bun";

export interface GitResult {
  readonly ok: boolean;
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

export async function runGit(dir: string, args: readonly string[]): Promise<GitResult> {
  const result = await $`git -C ${dir} ${args}`.quiet().nothrow();
  return { ok: result.exitCode === 0, code: result.exitCode, stdout: result.stdout.toString().trim(), stderr: result.stderr.toString().trim() };
}

export function lastLine(text: string): string {
  return text.split("\n").at(-1) ?? text;
}

export async function revParse(dir: string, ref: string): Promise<string | null> {
  const result = await runGit(dir, ["rev-parse", "--verify", "--quiet", ref]);
  return result.ok && result.stdout.length > 0 ? result.stdout : null;
}

export function treeOf(dir: string, sha: string): Promise<string | null> {
  return revParse(dir, `${sha}^{tree}`);
}
