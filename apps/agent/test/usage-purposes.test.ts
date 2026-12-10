import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { contentSha256 } from "@repo/agent-core";
import { FakeProvider, type AgentEvent, type Runtime } from "@repo/agent-core";
import { ensureHold, grantCredits, prisma } from "@repo/db";
import { createRepairTurn } from "../src/worker/browser-repair";

const STAMP = `purposes-${Date.now()}`;
const STARTING_CREDITS = 1_000_000;
const HOLD_CREDITS = 500_000;

const stubRuntime: Runtime & { flush(): Promise<void> } = {
  readFile: async () => "",
  writeFile: async () => {},
  writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
  listDir: async () => [],
  exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  flush: async () => {},
};

describe("the browser repair loop labels its usage", () => {
  let userId: string;
  let jobId: string;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${STAMP}@example.com`, hashPassword: "x" } });
    userId = user.id;
    await grantCredits({ userId, kind: "opening_balance", credits: STARTING_CREDITS, idempotencyKey: `open-${STAMP}` });
    const project = await prisma.project.create({ data: { name: STAMP, workspacePath: STAMP, userId } });
    const session = await prisma.session.create({ data: { projectId: project.id } });
    jobId = (await prisma.job.create({ data: { sessionId: session.id, projectId: project.id, fencingToken: 1, status: "RUNNING" } })).id;
    await ensureHold({ userId, jobId, targetRemainingCredits: HOLD_CREDITS });
  });

  afterAll(async () => {
    await prisma.billingEntry.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  });

  it("marks every usage event browser_repair", async () => {
    const events: AgentEvent[] = [];
    const repair = createRepairTurn({
      messages: [],
      provider: new FakeProvider([{ kind: "toolCall", toolCallId: "t1", toolName: "no_such_tool", args: {}, usage: { inputTokens: 10, outputTokens: 5 } }]),
      runtime: stubRuntime,
      emit: async (event) => void events.push(event),
      signal: new AbortController().signal,
      sessionId: "session",
      userId,
      jobId,
      worktreeDir: "/tmp/appwright-repair-not-a-repo",
    });
    expect(await repair("fix the layout")).toBe(false);
    expect(events.filter((event) => event.type === "usage").map((event) => event.purpose)).toEqual(["browser_repair"]);
  });
});
