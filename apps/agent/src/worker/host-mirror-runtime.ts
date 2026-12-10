import { rm } from "node:fs/promises";
import type { FileVersion, Runtime, WriteIfMatchResult } from "@repo/agent-core";
import { ATOMIC_TEMP_EXCLUDE_PATHSPEC } from "@repo/contracts/files";
import { safeResolve, writeProjectFile } from "@repo/contracts/files";
import { createLogger } from "@repo/logger";
import { execInDir, execViaRuntime } from "@repo/tools";
import { sessionWorktreePath } from "@repo/workspace";
import { SandboxMirror, mightChangeFiles } from "../mirror";
import { withWorkspace } from "./locks";
import { reconcileRevision, recordViolation, type ReconcileResult } from "./workspace-revision";

const log = createLogger("agent-job");

const STATUS_TIMEOUT_MS = 15_000;
const STATUS_ARGV = ["git", "status", "--porcelain", "-z", "--untracked-files=all", "--", ".", ATOMIC_TEMP_EXCLUDE_PATHSPEC];
const MAX_LOGGED_SKIPS = 20;

export class HostMirrorRuntime implements Runtime {
  private readonly mirror: SandboxMirror;
  readonly worktreeDir: string;

  constructor(
    private readonly inner: Runtime,
    private readonly projectId: string,
    private readonly sessionId: string,
  ) {
    this.worktreeDir = sessionWorktreePath(projectId, sessionId);
    this.mirror = new SandboxMirror({
      listChanges: async () => {
        const status = await this.inner.exec(STATUS_ARGV, { timeoutMs: STATUS_TIMEOUT_MS });
        if (status.exitCode !== 0) throw new Error(`git status exited ${status.exitCode}: ${status.stderr.trim()}`);
        return status.stdout;
      },
      readSandboxFile: (path) => this.inner.readFile(path),
      writeHostFile: (path, content) => writeProjectFile(this.projectId, path, content, this.sessionId),
      removeHostFile: (path) => this.removeHostFile(path),
    });
  }

  exclusive<T>(work: () => Promise<T>): Promise<T> {
    return withWorkspace(this.worktreeDir, work);
  }

  readFile(workspacePath: string): Promise<string> {
    return this.inner.readFile(workspacePath);
  }

  writeFile(workspacePath: string, content: string): Promise<void> {
    return this.exclusive(async () => {
      await this.inner.writeFile(workspacePath, content);
      await this.mirrorWrite(workspacePath, content);
    });
  }

  writeFileIfMatch(workspacePath: string, content: string, expected: FileVersion): Promise<WriteIfMatchResult> {
    return this.exclusive(async () => {
      const result = await this.inner.writeFileIfMatch(workspacePath, content, expected);
      if (result.kind === "written") await this.mirrorWrite(workspacePath, content);
      return result;
    });
  }

  listDir(workspacePath: string): Promise<string[]> {
    return this.inner.listDir(workspacePath);
  }

  exec(argv: string[], opts: { timeoutMs: number; cwd?: string }): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    if (!mightChangeFiles(argv)) return this.inner.exec(argv, opts);
    return this.exclusive(async () => {
      const result = await this.inner.exec(argv, opts);
      await this.syncSandboxChanges(argv[0] ?? "");
      return result;
    });
  }

  flush(): Promise<ReconcileResult> {
    return this.exclusive(async () => {
      await this.syncSandboxChanges("flush");
      const result = await reconcileRevision({
        sandbox: execViaRuntime(this.inner),
        host: execInDir(this.worktreeDir),
        copyToHost: async (path) => writeProjectFile(this.projectId, path, await this.inner.readFile(path), this.sessionId),
        removeFromHost: (path) => this.removeHostFile(path),
      });
      if (result.kind === "out-of-sync") recordViolation(this.worktreeDir, { reason: "workspace-out-of-sync", detail: result.detail });
      if (result.kind === "reconciled") log.warn("host mirror reconciled drifted paths", { sessionId: this.sessionId, paths: result.paths.slice(0, MAX_LOGGED_SKIPS) });
      return result;
    });
  }

  private removeHostFile(path: string): Promise<void> {
    return rm(safeResolve(this.projectId, path, this.sessionId), { force: true });
  }

  private async mirrorWrite(workspacePath: string, content: string): Promise<void> {
    try {
      await writeProjectFile(this.projectId, workspacePath, content, this.sessionId);
      this.mirror.remember(workspacePath, content);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(`Wrote ${workspacePath} in the sandbox but could not copy it to the host workspace: ${reason}`);
    }
  }

  private async syncSandboxChanges(command: string): Promise<void> {
    try {
      const report = await this.mirror.syncChanges();
      if (report.skipped.length > 0) {
        log.warn("host mirror skipped paths", { projectId: this.projectId, sessionId: this.sessionId, command, skipped: report.skipped.slice(0, MAX_LOGGED_SKIPS) });
      }
    } catch (err) {
      log.warn("host mirror sync failed", { projectId: this.projectId, sessionId: this.sessionId, command, err: err instanceof Error ? err.message : String(err) });
    }
  }
}
