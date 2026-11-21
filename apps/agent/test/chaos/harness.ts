import { $ } from "bun";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { enqueueJob, prisma } from "@repo/db";
import { sessionWorktreePath } from "@repo/workspace";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");
const WORKER_SCRIPT = resolve(import.meta.dir, "worker-process.ts");
const ARTIFACT_ROOT = resolve(import.meta.dir, "results");
const POLL_MS = 250;
const LOG_POLL_MS = 10;
const SEED_CREDITS = 1_000_000;

export function assertChaosDatabase(): void {
  if (!process.env.DATABASE_URL?.includes("appwright_chaos")) {
    throw new Error("Refusing to run chaos tests outside the appwright_chaos database. Use `bun run chaos`.");
  }
}

export const runStamp = new Date().toISOString().replace(/[:.]/g, "-");
const runDirectory = resolve(ARTIFACT_ROOT, runStamp);
function ensureRunDirectory(): string {
  mkdirSync(runDirectory, { recursive: true });
  return runDirectory;
}

export interface TimelineEntry { readonly atMs: number; readonly event: string }
const startedAt = Date.now();
const timeline: TimelineEntry[] = [];
export function mark(event: string): void {
  timeline.push({ atMs: Date.now() - startedAt, event });
}
export function saveEvidence(name: string, evidence: unknown): void {
  writeFileSync(resolve(ensureRunDirectory(), `${name}.json`), JSON.stringify({ evidence, timeline }, null, 2));
}

export interface ChaosWorker {
  readonly id: string;
  readonly process: ReturnType<typeof Bun.spawn>;
  readonly lines: string[];
  waitForLog: (pattern: string, timeoutMs: number) => Promise<void>;
}

export function spawnWorker(id: string, leaseMs: number): ChaosWorker {
  const env = { ...process.env, CHAOS_WORKER_ID: id, CHAOS_LEASE_MS: String(leaseMs) };
  const child = Bun.spawn(["bun", WORKER_SCRIPT], { cwd: REPO_ROOT, env, stdout: "pipe", stderr: "pipe" });
  const lines: string[] = [];
  const logFile = resolve(ensureRunDirectory(), `worker-${id}.log`);
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      const decoder = new TextDecoder();
      let buffer = "";
      for await (const chunk of stream as AsyncIterable<Uint8Array>) {
        buffer += decoder.decode(chunk);
        const parts = buffer.split("\n");
        buffer = parts.pop() ?? "";
        for (const line of parts) { lines.push(line); appendFileSync(logFile, `${line}\n`); }
      }
    })();
  }
  mark(`spawn ${id}`);
  return { id, process: child, lines, waitForLog: (pattern, timeoutMs) => waitUntil(() => lines.some((line) => line.includes(pattern)), timeoutMs, `${id} log "${pattern}"`, LOG_POLL_MS) };
}

export async function waitUntil(condition: () => boolean | Promise<boolean>, timeoutMs: number, label: string, intervalMs: number = POLL_MS): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await condition()) return;
    await Bun.sleep(intervalMs);
  }
  throw new Error(`timed out after ${timeoutMs} ms waiting for ${label}`);
}

export function signalWorker(worker: ChaosWorker, signal: "SIGKILL" | "SIGSTOP" | "SIGCONT" | "SIGTERM"): void {
  process.kill(worker.process.pid, signal);
  mark(`${signal} ${worker.id}`);
}

export interface Scenario { readonly userId: string; readonly projectId: string; readonly sessionId: string; readonly jobId: string; readonly worktreeDir: string }

export async function seedScenario(label: string): Promise<Scenario> {
  const tag = `${label}-${Date.now()}`;
  const user = await prisma.user.create({ data: { email: `chaos-${tag}@example.com`, hashPassword: "chaos", credits: SEED_CREDITS } });
  const projectId = `pc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await prisma.project.create({ data: { id: projectId, name: tag, workspacePath: projectId, userId: user.id } });
  const session = await prisma.session.create({ data: { projectId } });
  const worktreeDir = sessionWorktreePath(projectId, session.id);
  await $`mkdir -p ${worktreeDir}`.quiet();
  await $`git -C ${worktreeDir} init -q`.quiet();
  await $`git -C ${worktreeDir} config user.email chaos@example.com`.quiet();
  await $`git -C ${worktreeDir} config user.name chaos`.quiet();
  await Bun.write(`${worktreeDir}/README.md`, "# chaos\n");
  await $`git -C ${worktreeDir} add . && git -C ${worktreeDir} commit -q -m initial`.quiet();
  await prisma.message.create({ data: { sessionId: session.id, seq: 0, role: "user", type: "text", content: `Say hello (${tag}).` } });
  const job = await enqueueJob({ sessionId: session.id, projectId });
  mark(`seeded ${label} job=${job.id}`);
  return { userId: user.id, projectId, sessionId: session.id, jobId: job.id, worktreeDir };
}

export async function snapshot(scenario: Scenario) {
  const [job, messages, user, session, commits] = await Promise.all([
    prisma.job.findUniqueOrThrow({ where: { id: scenario.jobId } }),
    prisma.message.findMany({ where: { sessionId: scenario.sessionId }, orderBy: { seq: "asc" } }),
    prisma.user.findUniqueOrThrow({ where: { id: scenario.userId }, select: { credits: true } }),
    prisma.session.findUniqueOrThrow({ where: { id: scenario.sessionId }, select: { costCredits: true, status: true } }),
    $`git -C ${scenario.worktreeDir} log --pretty=%s`.text(),
  ]);
  return {
    jobStatus: job.status,
    retryCount: job.retryCount,
    workerId: job.workerId,
    error: job.error,
    assistantReplies: messages.filter((message) => message.role === "assistant" && message.content.startsWith("Done by")).length,
    messageCount: messages.length,
    creditsSpent: SEED_CREDITS - Number(user.credits),
    sessionCostCredits: Number(session.costCredits),
    sessionStatus: session.status,
    agentCommits: commits.split("\n").filter((subject) => subject.startsWith("agent:")).length,
  };
}

export async function jobStatus(jobId: string): Promise<string> {
  return (await prisma.job.findUniqueOrThrow({ where: { id: jobId } })).status;
}

export async function cancelStaleJobs(): Promise<number> {
  const result = await prisma.job.updateMany({
    where: { status: { notIn: ["SUCCEEDED", "FAILED", "CANCELLED"] } },
    data: { status: "CANCELLED", error: "cancelled by chaos run reset (row preserved as evidence)" },
  });
  return result.count;
}
