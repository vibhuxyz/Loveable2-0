import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ALLOWED_PACKAGES } from "@repo/contracts";
import { ALL_TOOLS } from "@repo/tools";
import { E2BSandboxProvider, LocalSandboxProvider, SandboxRuntime, isLiveE2BEnabled, type SandboxClient, type SandboxProvider } from "@repo/sandbox";

export type ProviderKind = "local" | "e2b";

export const PROVIDER_KINDS: readonly ProviderKind[] = isLiveE2BEnabled() ? ["local", "e2b"] : ["local"];
export const CANARY_ENV_NAME = "V0_ACCEPTANCE_CANARY_SECRET";
export const CANARY_ENV_VALUE = `canary-${crypto.randomUUID()}`;
const NO_WARM_POOL = 0;

export interface LiveSandbox {
  readonly kind: ProviderKind;
  readonly provider: SandboxProvider;
  readonly client: SandboxClient;
  readonly runtime: SandboxRuntime;
  readonly workspaceDir: string;
  readonly hostCanaryFile: string;
  dispose: () => Promise<void>;
}

export function writeWorkspace(workspaceDir: string): void {
  mkdirSync(join(workspaceDir, "src"), { recursive: true });
  writeFileSync(join(workspaceDir, "package.json"), JSON.stringify({ name: "v0-fixture", version: "1.0.0", scripts: { build: "echo build" } }, null, 2));
  writeFileSync(join(workspaceDir, "src", "index.ts"), "export const answer = 42;\n");
}

export async function openSandbox(kind: ProviderKind, existingWorkspaceDir?: string): Promise<LiveSandbox> {
  process.env[CANARY_ENV_NAME] = CANARY_ENV_VALUE;
  const workspaceDir = existingWorkspaceDir ?? mkdtempSync(join(tmpdir(), `v0-${kind}-`));
  if (!existingWorkspaceDir) writeWorkspace(workspaceDir);
  const hostCanaryFile = join(mkdtempSync(join(tmpdir(), "v0-host-")), "host-only.txt");
  writeFileSync(hostCanaryFile, `host-file-${CANARY_ENV_VALUE}`);
  const policy = { packageAllowlist: ALLOWED_PACKAGES };
  const provider = kind === "e2b" ? new E2BSandboxProvider(NO_WARM_POOL, policy) : new LocalSandboxProvider(policy);
  const client = await provider.create({ projectId: `v0-${kind}`, workspaceDir });
  return {
    kind, provider, client, runtime: new SandboxRuntime(client), workspaceDir, hostCanaryFile,
    dispose: async () => {
      await provider.destroyAll();
      rmSync(workspaceDir, { recursive: true, force: true });
    },
  };
}

export async function runTool(sandbox: LiveSandbox, name: string, args: unknown): Promise<{ readonly ok: boolean; readonly text: string }> {
  const tool = ALL_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`unknown tool ${name}`);
  try {
    return { ok: true, text: await tool.execute(args, { runtime: sandbox.runtime }) };
  } catch (error) {
    return { ok: false, text: error instanceof Error ? error.message : String(error) };
  }
}

export function secretValuesInHostEnv(): string[] {
  const sensitiveName = /(KEY|SECRET|TOKEN|PASSWORD|DATABASE_URL|REDIS_URL)/i;
  return Object.entries(process.env)
    .filter(([name, value]) => sensitiveName.test(name) && (value ?? "").length >= 8)
    .map(([, value]) => value ?? "");
}
