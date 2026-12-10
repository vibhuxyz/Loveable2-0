import { afterEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { z } from "zod";
import type { ApiClient } from "../../src/app-build/api";
import { restartBuiltApp } from "../../src/app-build/checks";

const SERVER_SOURCE = 'const server = Bun.serve({ port: 0, fetch: () => new Response("ok") });\nconsole.log(server.port);\n';
const RESTART_TIMEOUT_MS = 60_000;
const cleanups: (() => Promise<unknown>)[] = [];

afterEach(async () => {
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
});

async function startServer(cwd: string): Promise<{ readonly port: number; readonly process: Bun.Subprocess }> {
  await writeFile(path.join(cwd, "server.ts"), SERVER_SOURCE);
  const child = Bun.spawn(["bun", "server.ts"], { cwd, stdout: "pipe", stderr: "ignore" });
  cleanups.push(async () => child.kill());
  const reader = child.stdout.getReader();
  const first = await reader.read();
  reader.releaseLock();
  return { port: Number(new TextDecoder().decode(first.value).trim()), process: child };
}

async function tempDir(label: string): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), `restart-${label}-`));
  cleanups.push(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function previewClient(workspaceDir: string): ApiClient {
  const client: ApiClient = {
    baseUrl: "http://api.invalid",
    token: undefined,
    withToken: () => client,
    async request<T>(input: { schema: z.ZodType<T> }) {
      const restarted = await startServer(workspaceDir);
      return input.schema.parse({ devPort: restarted.port });
    },
  };
  return client;
}

describe("restartBuiltApp", () => {
  it("stops the app process inside the workspace and serves again from a new process", async () => {
    const workspaceDir = await tempDir("inside");
    const running = await startServer(workspaceDir);
    const result = await restartBuiltApp({ client: previewClient(workspaceDir), sessionId: "s", workspaceDir, baseUrl: `http://localhost:${running.port}` });
    expect(result.ok).toBe(true);
    expect(await running.process.exited).not.toBeNull();
    if (result.ok) expect(await (await fetch(result.baseUrl)).text()).toBe("ok");
  }, RESTART_TIMEOUT_MS);

  it("refuses to stop a process that runs outside the app workspace", async () => {
    const [workspaceDir, elsewhere] = await Promise.all([tempDir("workspace"), tempDir("elsewhere")]);
    const foreign = await startServer(elsewhere);
    const result = await restartBuiltApp({ client: previewClient(workspaceDir), sessionId: "s", workspaceDir, baseUrl: `http://localhost:${foreign.port}` });
    expect(result).toMatchObject({ ok: false, reason: expect.stringContaining("does not run inside the app workspace") });
    expect(await (await fetch(`http://localhost:${foreign.port}`)).text()).toBe("ok");
  }, RESTART_TIMEOUT_MS);

  it("reports a port nothing listens on instead of pretending to restart", async () => {
    const workspaceDir = await tempDir("idle");
    const idle = await startServer(workspaceDir);
    idle.process.kill();
    await idle.process.exited;
    const result = await restartBuiltApp({ client: previewClient(workspaceDir), sessionId: "s", workspaceDir, baseUrl: `http://localhost:${idle.port}` });
    expect(result).toMatchObject({ ok: false, reason: expect.stringContaining("nothing is listening") });
  }, RESTART_TIMEOUT_MS);
});
