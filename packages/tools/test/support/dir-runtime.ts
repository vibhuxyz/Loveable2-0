import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { compareAndWrite, type FileVersion, type Runtime, type WriteIfMatchResult } from "@repo/agent-core";

export class DirRuntime implements Runtime {
  constructor(readonly root: string) {}

  private resolve(relative: string): string {
    return path.join(this.root, relative);
  }

  readFile(relative: string): Promise<string> {
    return readFile(this.resolve(relative), "utf8");
  }

  async writeFile(relative: string, content: string): Promise<void> {
    await mkdir(path.dirname(this.resolve(relative)), { recursive: true });
    await writeFile(this.resolve(relative), content);
  }

  writeFileIfMatch(relative: string, content: string, expected: FileVersion): Promise<WriteIfMatchResult> {
    return this.compareAndWrite(relative, content, expected);
  }

  private readonly compareAndWrite = compareAndWrite({
    readIfExists: (relative) => readFile(this.resolve(relative), "utf8").catch((error: unknown) => {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
      throw error;
    }),
    replace: (relative, content) => this.writeFile(relative, content),
  });

  async listDir(relative: string): Promise<string[]> {
    const entries = await readdir(this.resolve(relative), { recursive: true });
    return entries.map(String).sort();
  }

  async exec(argv: string[], opts: { timeoutMs: number; cwd?: string }): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const proc = Bun.spawn(argv, { cwd: opts.cwd ? this.resolve(opts.cwd) : this.root, stdout: "pipe", stderr: "pipe" });
    const timer = setTimeout(() => proc.kill(), opts.timeoutMs);
    const [stdout, stderr, exitCode] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    clearTimeout(timer);
    return { stdout, stderr, exitCode };
  }
}
