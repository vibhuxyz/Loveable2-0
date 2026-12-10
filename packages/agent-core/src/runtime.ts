import { replaceFileAtomically } from "@repo/contracts/files";
import { safeResolve } from "@repo/contracts/files";
import { compareAndWrite, type FileVersion, type WriteFileIfMatch, type WriteIfMatchResult } from "./file-version";

// Runtime — the execution seam (D27). The agent is a CLIENT of a runtime, never
// a resident: it never touches node:fs / node:child_process, and it never
// handles an absolute path (D28 — /workspace is the only root).
//
// LocalRuntime satisfies that literally: it uses Bun's native globals
// (Bun.file, Bun.write, Bun.spawn, Bun.Glob) instead of `import ... from "node:fs"`.
// Same interface will have an HTTP-backed implementation at V3 (D22) — the
// caller code does not change.

const IGNORED_SEGMENTS = ["node_modules", ".git", "dist", ".vite", ".turbo"];

const NOTHING_LEFT_TO_SIGNAL: ReadonlySet<unknown> = new Set(["ESRCH", "EPERM"]);

function isNothingLeftToSignal(error: unknown): boolean {
  return error instanceof Error && "code" in error && NOTHING_LEFT_TO_SIGNAL.has(error.code);
}

function killProcessGroup(pid: number): void {
  try {
    process.kill(-pid, "SIGKILL");
  } catch (error) {
    if (!isNothingLeftToSignal(error)) throw error;
  }
}

export interface Runtime {
  readFile(workspacePath: string): Promise<string>;
  writeFile(workspacePath: string, content: string): Promise<void>;
  writeFileIfMatch(workspacePath: string, content: string, expected: FileVersion): Promise<WriteIfMatchResult>;
  listDir(workspacePath: string): Promise<string[]>;
  exec(
    argv: string[],
    opts: { timeoutMs: number; cwd?: string },
  ): Promise<{ stdout: string; stderr: string; exitCode: number }>;
}

// LocalRuntime resolves every workspace-relative path against one project's
// root via safeResolve() (@repo/contracts) — the same fence the API uses, so
// the agent and the file-tree UI never disagree about where a workspace is.
export class LocalRuntime implements Runtime {
  constructor(
    private readonly projectId: string,
    private readonly sessionId?: string,
  ) {}

  private readonly compareAndWrite: WriteFileIfMatch = compareAndWrite({
    readIfExists: async (workspacePath) => {
      const file = Bun.file(this.resolve(workspacePath));
      return (await file.exists()) ? file.text() : undefined;
    },
    replace: (workspacePath, content) => this.writeFile(workspacePath, content),
  });

  private resolve(workspacePath: string): string {
    return safeResolve(this.projectId, workspacePath, this.sessionId);
  }

  writeFileIfMatch(workspacePath: string, content: string, expected: FileVersion): Promise<WriteIfMatchResult> {
    return this.compareAndWrite(workspacePath, content, expected);
  }

  async readFile(workspacePath: string): Promise<string> {
    return Bun.file(this.resolve(workspacePath)).text();
  }

  async writeFile(workspacePath: string, content: string): Promise<void> {
    await replaceFileAtomically(this.resolve(workspacePath), content);
  }

  async listDir(workspacePath: string): Promise<string[]> {
    const root = this.resolve(workspacePath);
    const glob = new Bun.Glob("**/*");
    const entries: string[] = [];
    for await (const entry of glob.scan({ cwd: root, dot: false })) {
      // node_modules alone can be tens of thousands of files — walking it
      // blows the tool result straight through truncate() and wastes the
      // agent's whole budget reading nothing useful.
      if (
        IGNORED_SEGMENTS.some(
          (seg) =>
            entry === seg ||
            entry.startsWith(`${seg}/`) ||
            entry.includes(`/${seg}/`),
        )
      ) {
        continue;
      }
      entries.push(entry);
    }
    return entries.sort();
  }

  async exec(
    argv: string[],
    opts: { timeoutMs: number; cwd?: string },
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const cwd = opts.cwd ? this.resolve(opts.cwd) : this.resolve(".");
    // NEVER shell: true with model-supplied input — argv array only.
    const proc = Bun.spawn(argv, { cwd, stdout: "pipe", stderr: "pipe", detached: true });
    const output = Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
    const timeout = setTimeout(() => killProcessGroup(proc.pid), opts.timeoutMs);
    try {
      const exitCode = await proc.exited;
      killProcessGroup(proc.pid);
      const [stdout, stderr] = await output;
      return { stdout, stderr, exitCode };
    } finally {
      clearTimeout(timeout);
    }
  }
}
