import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { LocalSandboxProvider } from "@repo/sandbox";
import { sessionWorktreePath, WORKSPACES_DIR } from "@repo/workspace";
import { HostMirrorRuntime } from "../../src/worker/host-mirror-runtime";
import { recordViolation, resetRevisions, revisionState, revisionVerdict, runStable, treeHashOf } from "../../src/worker/workspace-revision";
import { commitAll, git, initRepo, writeFiles } from "./support/git-fixture";
import { openLocalSandbox } from "./support/local-sandbox";

const VERIFY_HOLD_MS = 300;

describe("harness: one revision from sandbox to host (local sandbox, real git)", () => {
  const provider = new LocalSandboxProvider();
  const projectId = `hws${Date.now().toString(36)}`;
  const sessionId = `s${Date.now().toString(36)}`;
  const hostDir = sessionWorktreePath(projectId, sessionId);
  let sandboxDir = "";
  let runtime: HostMirrorRuntime;

  beforeAll(async () => {
    const origin = await mkdtemp(path.join(tmpdir(), "aw-harness-origin-"));
    await initRepo(origin);
    await writeFiles(origin, { "src/page.ts": "export const title = 'one';\n" });
    await commitAll(origin, "initial");
    sandboxDir = await mkdtemp(path.join(tmpdir(), "aw-harness-sandbox-"));
    await rm(sandboxDir, { recursive: true });
    await mkdir(path.dirname(hostDir), { recursive: true });
    await git(tmpdir(), "clone", "-q", origin, sandboxDir);
    await git(tmpdir(), "clone", "-q", origin, hostDir);
    runtime = new HostMirrorRuntime(await openLocalSandbox(provider, sandboxDir), projectId, sessionId);
    resetRevisions(hostDir);
  });

  afterAll(async () => {
    await provider.destroyAll();
    await rm(path.join(WORKSPACES_DIR, projectId), { recursive: true, force: true });
    await rm(sandboxDir, { recursive: true, force: true });
  });

  it("3. host drift is reconciled to the sandbox tree; a path the host cannot take blocks the turn", async () => {
    await runtime.writeFile("src/page.ts", "export const title = 'two';\n");
    await writeFile(path.join(hostDir, "src/page.ts"), "export const title = 'drifted';\n");
    const reconciled = await runtime.flush();
    expect(reconciled.kind).toBe("reconciled");
    expect(await readFile(path.join(hostDir, "src/page.ts"), "utf8")).toBe("export const title = 'two';\n");
    const [sandboxTree, hostTree] = await Promise.all([treeHashOf(sandboxDir), treeHashOf(hostDir)]);
    expect(sandboxTree).toEqual(hostTree);

    await mkdir(path.join(hostDir, "src/blocked.ts"), { recursive: true });
    await writeFile(path.join(hostDir, "src/blocked.ts/keep"), "x");
    await writeFile(path.join(sandboxDir, "src/blocked.ts"), "export {};\n");
    const outcome = await runtime.flush().then((result) => result.kind, (error: unknown) => `threw: ${String(error)}`);
    expect(outcome).not.toBe("in-sync");
    expect(outcome).not.toBe("reconciled");
    const current = await treeHashOf(hostDir);
    const verdict = revisionVerdict({ kind: "verified" }, revisionState(hostDir), current.ok ? current.treeHash : "");
    expect(verdict).toMatchObject({ kind: "blocked", reason: "workspace-out-of-sync" });
    await rm(path.join(hostDir, "src/blocked.ts"), { recursive: true, force: true });
    await rm(path.join(sandboxDir, "src/blocked.ts"), { force: true });
  });

  it("13. a writer waits for verification to finish; a write that bypasses the lock blocks the turn", async () => {
    resetRevisions(hostDir);
    const order: string[] = [];
    const verification = runStable(hostDir, async () => {
      order.push("verify-start");
      await Bun.sleep(VERIFY_HOLD_MS);
      order.push("verify-end");
    });
    await Bun.sleep(VERIFY_HOLD_MS / 3);
    const write = runtime.writeFile("src/page.ts", "export const title = 'after verify';\n").then(() => order.push("write"));
    const [run] = await Promise.all([verification, write]);
    expect(order).toEqual(["verify-start", "verify-end", "write"]);
    expect(run.kind).toBe("stable");

    const bypassed = await runStable(hostDir, async () => writeFile(path.join(hostDir, "src/page.ts"), "export const title = 'sneaky';\n"));
    expect(bypassed.kind).toBe("changed");
    if (bypassed.kind === "changed") recordViolation(hostDir, { reason: "changed-during-verify", detail: bypassed.detail });
    const current = await treeHashOf(hostDir);
    expect(revisionVerdict({ kind: "verified" }, revisionState(hostDir), current.ok ? current.treeHash : "")).toMatchObject({ kind: "blocked", reason: "changed-during-verify" });
  });
});
