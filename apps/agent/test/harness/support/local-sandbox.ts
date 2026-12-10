import type { Runtime } from "@repo/agent-core";
import { LocalSandboxProvider, SandboxRuntime } from "@repo/sandbox";

export async function openLocalSandbox(provider: LocalSandboxProvider, workspaceDir: string): Promise<SandboxRuntime> {
  const sandbox = await provider.create({ projectId: "harness", workspaceDir });
  return new SandboxRuntime(sandbox);
}

export type FlushableRuntime = Runtime & { flush(): Promise<void> };

export function withoutMirror(runtime: Runtime): FlushableRuntime {
  return {
    readFile: (path) => runtime.readFile(path),
    writeFile: (path, content) => runtime.writeFile(path, content),
    writeFileIfMatch: (path, content, expected) => runtime.writeFileIfMatch(path, content, expected),
    listDir: (path) => runtime.listDir(path),
    exec: (argv, opts) => runtime.exec(argv, opts),
    flush: async () => {},
  };
}
