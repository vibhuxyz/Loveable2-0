import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { contentSha256 } from "@repo/agent-core";
import { beginMutation, pendingMutations, prisma, settleMutation } from "@repo/db";
import { LocalSandboxProvider, type SandboxRuntime } from "@repo/sandbox";
import { ALL_TOOLS, JournaledRuntime, guardTools, mutationKey, recoverPendingMutations } from "@repo/tools";
import { callTool, say } from "../support/step-provider";
import { createDbFixture, uniqueStamp, type DbFixture } from "./support/db-fixture";
import { commitAll, initRepo, writeFiles } from "./support/git-fixture";
import { CLEANUP_TIMEOUT_MS, HARNESS_TEMP_PREFIX, SETUP_TIMEOUT_MS, SHORT_TIMEOUT_MS, runCleanup } from "./support/lifecycle";
import { openLocalSandbox } from "./support/local-sandbox";
import { runScripted } from "./support/scripted-loop";

const journal = { begin: beginMutation, settle: settleMutation };
const ORIGINAL = "export const a = 1;\n";
const INSERTED = "export const a = 1;\nexport const b = 2;\n";

describe("harness: tool reliability (local sandbox, test Postgres, scripted provider)", () => {
  const provider = new LocalSandboxProvider();
  let dir = "";
  let sandbox: SandboxRuntime;
  let db: DbFixture | undefined;
  const sessionId = () => db?.sessionId ?? "";

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), `${HARNESS_TEMP_PREFIX}tools-`));
    await initRepo(dir);
    await writeFiles(dir, { "src/a.ts": ORIGINAL, "src/shared.ts": "export const owner = 'none';\n" });
    await commitAll(dir, "initial");
    sandbox = await openLocalSandbox(provider, dir);
    db = await createDbFixture(uniqueStamp("tools"));
  }, SETUP_TIMEOUT_MS);

  afterAll(() => runCleanup([
    ["stop local sandboxes", () => provider.destroyAll()],
    ["delete fixture rows", () => db?.cleanup()],
    ["remove temp repo", () => rm(dir, { recursive: true, force: true })],
  ]), CLEANUP_TIMEOUT_MS);

  it("1. a duplicated edit and a replayed job apply the change once", async () => {
    const runtime = new JournaledRuntime(sandbox, { sessionId: sessionId(), journal });
    const edit = { path: "src/a.ts", oldString: ORIGINAL, newString: INSERTED };
    const run = await runScripted(runtime, [() => callTool("read_file", { path: "src/a.ts" }), () => callTool("edit_file", edit), () => callTool("edit_file", edit), () => say("done")]);
    expect(run.stopReason).toBe("completed");
    expect(await readFile(path.join(dir, "src/a.ts"), "utf8")).toBe(INSERTED);
    const replay = await runtime.writeFileIfMatch("src/a.ts", `${INSERTED}export const c = 3;\n`, { kind: "sha256", sha256: contentSha256(INSERTED) });
    const again = await runtime.writeFileIfMatch("src/a.ts", `${INSERTED}export const c = 3;\n`, { kind: "sha256", sha256: contentSha256(INSERTED) });
    expect([replay.kind, again.kind]).toEqual(["written", "written"]);
    expect((await readFile(path.join(dir, "src/a.ts"), "utf8")).match(/export const c/g)).toHaveLength(1);
    expect(await prisma.toolMutation.count({ where: { sessionId: sessionId(), path: "src/a.ts", status: "applied" } })).toBeGreaterThanOrEqual(1);
  }, SHORT_TIMEOUT_MS);

  it("2. concurrent writers: a stale write is refused, a reread retry succeeds, and no update is lost", async () => {
    const taskA = guardTools(ALL_TOOLS).tools;
    const taskB = guardTools(ALL_TOOLS).tools;
    const tool = (tools: typeof taskA, name: string) => tools.find((candidate) => candidate.name === name);
    const ctx = { runtime: sandbox };
    await tool(taskA, "read_file")?.execute({ path: "src/shared.ts" }, ctx);
    await tool(taskB, "read_file")?.execute({ path: "src/shared.ts" }, ctx);
    await tool(taskA, "write_file")?.execute({ path: "src/shared.ts", content: "export const owner = 'A';\n" }, ctx);
    const staleWrite = tool(taskB, "write_file")?.execute({ path: "src/shared.ts", content: "export const owner = 'B';\n" }, ctx);
    await expect(staleWrite ?? Promise.resolve("missing tool")).rejects.toThrow("changed since you last read it");
    expect(await readFile(path.join(dir, "src/shared.ts"), "utf8")).toBe("export const owner = 'A';\n");
    expect(await tool(taskB, "read_file")?.execute({ path: "src/shared.ts" }, ctx)).toContain("owner = 'A'");
    await tool(taskB, "write_file")?.execute({ path: "src/shared.ts", content: "export const owner = 'A then B';\n" }, ctx);
    expect(await readFile(path.join(dir, "src/shared.ts"), "utf8")).toBe("export const owner = 'A then B';\n");
    const current = { kind: "sha256" as const, sha256: contentSha256("export const owner = 'A then B';\n") };
    const raced = await Promise.all([sandbox.writeFileIfMatch("src/shared.ts", "x1\n", current), sandbox.writeFileIfMatch("src/shared.ts", "x2\n", current)]);
    expect(raced.map((result) => result.kind).sort()).toEqual(["conflict", "written"]);
  }, SHORT_TIMEOUT_MS);

  it("10. a crash between the file write and the journal update is finalized once on recovery", async () => {
    const before = "export const a = 1;\n";
    const after = "export const a = 1;\nexport const crashed = true;\n";
    await sandbox.writeFile("src/crash.ts", before);
    const expected = { kind: "sha256" as const, sha256: contentSha256(before) };
    const postSha256 = contentSha256(after);
    const key = mutationKey({ sessionId: sessionId(), path: "src/crash.ts", expected, postSha256 });
    await beginMutation({ mutationKey: key, sessionId: sessionId(), path: "src/crash.ts", preVersion: expected.sha256, postSha256, content: after });
    await sandbox.writeFileIfMatch("src/crash.ts", after, expected);
    const report = await recoverPendingMutations(sandbox, journal, await pendingMutations(sessionId()));
    expect(report).toEqual({ applied: ["src/crash.ts"], conflicted: [] });
    expect(await readFile(path.join(dir, "src/crash.ts"), "utf8")).toBe(after);
    const row = await prisma.toolMutation.findUniqueOrThrow({ where: { mutationKey: key } });
    expect([row.status, row.pendingContentEncrypted]).toEqual(["applied", null]);
  }, SHORT_TIMEOUT_MS);
});
