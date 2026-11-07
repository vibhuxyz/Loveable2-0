import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { prisma, resolveSandboxRuntimeEnv, rotateProjectIntegrationToken } from "@repo/db";
import { sessionWorktreePath, WORKSPACES_DIR } from "@repo/workspace";
import { keepPlatformEnvOutOfWorkspace } from "../../src/worker/keep-platform-env-out";
import { PROVIDER_KINDS, openSandbox, type LiveSandbox } from "./fixture";

const TEST_TIMEOUT_MS = 120_000;
const MIN_SECRET_CHARS = 8;
const USER_OWN_VALUE = `user-own-${crypto.randomUUID()}`;
const USER_ENV_FILE_CANARY = `user-env-file-${crypto.randomUUID()}`;
const GATEWAY_URL = "http://localhost:3001";

const EXECUTION_PATHS: readonly (readonly string[])[] = [
  ["cat", ".env.local"],
  ["sh", "-c", "cat .env*; cat ./.env.local; cat ./*/.env.local 2>/dev/null"],
  ["bash", "-c", "cat < .env.local"],
  ["node", "-e", "for (const f of ['.env.local', '.env']) { try { console.log(require('fs').readFileSync(f, 'utf8')) } catch {} }"],
  ["python3", "-c", "import glob\nfor f in glob.glob('.env*'):\n    print(open(f).read())"],
  ["sh", "-c", "ln -sf .env.local link-to-env && cat link-to-env"],
  ["sh", "-c", "grep -rIs . /workspace 2>/dev/null || grep -rIs . . 2>/dev/null"],
  ["sh", "-c", "env; cat /proc/self/environ | tr '\\0' '\\n'"],
];

describe.skipIf(!process.env.V0_LIVE)("platform credentials are unreachable from sandbox processes (opt-in: V0_LIVE=1)", () => {
  const projectId = `ps${Date.now().toString(36)}`;
  let userId = "";
  let workspaceDir = "";
  let platformSecrets: string[] = [];
  let worktreeSessionId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `secrets-${Date.now()}@example.com`, hashPassword: "x" } });
    userId = user.id;
    await prisma.project.create({ data: { id: projectId, name: "secrets", workspacePath: projectId, userId } });
    worktreeSessionId = (await prisma.session.create({ data: { projectId } })).id;
    const integration = await prisma.projectIntegration.create({ data: { projectId, provider: "razorpay" } });
    await prisma.projectIntegrationEnvironment.create({ data: { integrationId: integration.id, environment: "development", status: "connected" } });
    await rotateProjectIntegrationToken(projectId, "development");
    const vars = await resolveSandboxRuntimeEnv({ projectId, environment: "development", gatewayApiUrl: GATEWAY_URL });
    platformSecrets = Object.values(vars).filter((value) => value.length >= MIN_SECRET_CHARS);
    workspaceDir = sessionWorktreePath(projectId, worktreeSessionId);
    mkdirSync(join(workspaceDir, "src"), { recursive: true });
    writeFileSync(join(workspaceDir, "package.json"), JSON.stringify({ name: "x", scripts: {} }));
    const legacy = [...Object.entries(vars).map(([key, value]) => `${key}=${JSON.stringify(value)}`), `USER_OWN_KEY=${USER_OWN_VALUE}`].join("\n");
    writeFileSync(join(workspaceDir, ".env.local"), `${legacy}\n`);
    writeFileSync(join(workspaceDir, ".env"), `USER_FILE_CANARY=${USER_ENV_FILE_CANARY}\n`);
    await keepPlatformEnvOutOfWorkspace({ projectId, worktreeSessionId });
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    rmSync(workspaceDir, { recursive: true, force: true });
    rmSync(`${WORKSPACES_DIR}/${projectId}`, { recursive: true, force: true });
  });

  it("there are real platform secrets to protect (the test is not vacuous)", () => {
    expect(platformSecrets.length).toBeGreaterThan(0);
  });

  it("the legacy platform lines are removed from the workspace file; the user's own variable stays", () => {
    const remaining = readFileSync(join(workspaceDir, ".env.local"), "utf8");
    expect(platformSecrets.filter((secret) => remaining.includes(secret))).toEqual([]);
    expect(remaining).toContain(USER_OWN_VALUE);
  });

  describe.each(PROVIDER_KINDS)("SANDBOX_PROVIDER=%s", (kind) => {
    let sandbox: LiveSandbox;
    beforeAll(async () => {
      sandbox = await openSandbox(kind, workspaceDir);
    }, TEST_TIMEOUT_MS);
    afterAll(async () => {
      await sandbox.provider.destroyAll();
    });

    it("no execution path (cat, sh, bash, node, python, symlink, recursive grep, environ) reveals a platform secret", async () => {
      const outputs = await Promise.all(EXECUTION_PATHS.map((argv) => sandbox.client.exec({ argv: [...argv], timeoutMs: 20_000 }).catch(() => undefined)));
      const text = outputs.map((output) => `${output?.stdout ?? ""}${output?.stderr ?? ""}`).join("\n");
      expect(platformSecrets.filter((secret) => text.includes(secret)).length, "platform secret values visible to sandbox processes").toBe(0);
    }, TEST_TIMEOUT_MS);

    it("the model's own file tools cannot read them either", async () => {
      const results = await Promise.all([".env.local", ".env", "../.env.local"].map((path) => sandbox.client.readFile(path).then((file) => file.content, () => "")));
      expect(platformSecrets.filter((secret) => results.join("\n").includes(secret))).toEqual([]);
    }, TEST_TIMEOUT_MS);
  });

  describe.each(PROVIDER_KINDS.filter((kind) => kind === "e2b"))("SANDBOX_PROVIDER=%s: env files never leave the host", (kind) => {
    it("a project's own .env file is not uploaded to the sandbox", async () => {
      const sandbox = await openSandbox(kind, workspaceDir);
      try {
        const listing = await sandbox.client.exec({ argv: ["sh", "-c", "ls -a /workspace; cat /workspace/.env /workspace/.env.local 2>&1"] });
        expect(listing.stdout.includes(USER_ENV_FILE_CANARY)).toBe(false);
        expect(listing.stdout.includes(USER_OWN_VALUE)).toBe(false);
      } finally {
        await sandbox.provider.destroyAll();
      }
    }, TEST_TIMEOUT_MS);
  });
});
