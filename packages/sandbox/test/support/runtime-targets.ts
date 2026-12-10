import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalRuntime, type Runtime } from "@repo/agent-core";
import { LocalSandboxProvider, SandboxRuntime } from "../../src";

export interface RuntimeTarget {
  readonly runtime: Runtime;
  readonly dir: string;
  close(): Promise<void>;
}

export type RuntimeKind = "local-runtime" | "sandbox-supervisor";

export const RUNTIME_KINDS: readonly RuntimeKind[] = ["local-runtime", "sandbox-supervisor"];

export function localProjectDir(projectId: string): { root: string; dir: string } {
  const root = mkdtempSync(join(tmpdir(), "aw-conformance-root-"));
  const dir = join(root, projectId);
  mkdirSync(dir, { recursive: true });
  return { root, dir };
}

export async function openRuntimeTarget(kind: RuntimeKind): Promise<RuntimeTarget> {
  if (kind === "local-runtime") {
    const projectId = `conformance-${Date.now()}`;
    const { root, dir } = localProjectDir(projectId);
    process.env.WORKSPACE_ROOT = root;
    return { runtime: new LocalRuntime(projectId), dir, close: async () => rmSync(root, { recursive: true, force: true }) };
  }
  const dir = mkdtempSync(join(tmpdir(), "aw-conformance-sandbox-"));
  const provider = new LocalSandboxProvider();
  const runtime = new SandboxRuntime(await provider.create({ projectId: "conformance", workspaceDir: dir }));
  return {
    runtime,
    dir,
    close: async () => {
      await provider.destroyAll();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
