import type { FileVersion, FileVersionTracker } from "@repo/agent-core";
import { normalizeWorkspacePath } from "./workspace-path";

export class FileVersions implements FileVersionTracker {
  private readonly versions = new Map<string, FileVersion>();

  seen(path: string): FileVersion | undefined {
    return this.versions.get(normalizeWorkspacePath(path));
  }

  record(path: string, version: FileVersion): void {
    this.versions.set(normalizeWorkspacePath(path), version);
  }

  clear(): void {
    this.versions.clear();
  }
}
