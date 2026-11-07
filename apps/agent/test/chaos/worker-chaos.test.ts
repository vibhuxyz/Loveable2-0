import { afterEach, beforeAll, describe, expect, it } from "bun:test";
import {
  assertChaosDatabase, cancelStaleJobs, jobStatus, mark, saveEvidence, seedScenario, signalWorker, snapshot, spawnWorker, waitUntil,
  type ChaosWorker, type Scenario,
} from "./harness";

const LEASE_MS = 12_000;
const LOG_TIMEOUT_MS = 60_000;
const RECOVERY_TIMEOUT_MS = LEASE_MS * 4;
const TEST_TIMEOUT_MS = 180_000;
const SANDBOX_ATTACHED = "job sandbox attached";
const TURN_COMMITTED = "turn commit";
const JOB_FINISHED = "job finished";
const LEASE_LOST = "lost the job lease";
const TERMINAL: ReadonlySet<string> = new Set(["SUCCEEDED", "FAILED", "CANCELLED"]);

const live: ChaosWorker[] = [];
function start(id: string): ChaosWorker {
  const worker = spawnWorker(id, LEASE_MS);
  live.push(worker);
  return worker;
}
async function untilTerminal(scenario: Scenario, timeoutMs: number): Promise<void> {
  await waitUntil(async () => TERMINAL.has(await jobStatus(scenario.jobId)), timeoutMs, `job ${scenario.jobId} terminal`);
}

let baseline: Awaited<ReturnType<typeof snapshot>>;

describe.skipIf(!process.env.CHAOS)("worker chaos (real processes, real Postgres, dedicated appwright_chaos database)", () => {
  beforeAll(async () => {
    assertChaosDatabase();
    await cancelStaleJobs();
  });
  afterEach(async () => {
    for (const worker of live.splice(0)) worker.process.kill("SIGKILL");
    await cancelStaleJobs();
  });

  it("control: an undisturbed run bills once, replies once and commits once", async () => {
    const scenario = await seedScenario("control");
    const worker = start("w-control");
    await untilTerminal(scenario, RECOVERY_TIMEOUT_MS);
    baseline = await snapshot(scenario);
    saveEvidence("control", baseline);
    expect(baseline).toMatchObject({ jobStatus: "SUCCEEDED", retryCount: 0, assistantReplies: 1, agentCommits: 1 });
    expect(baseline.creditsSpent).toBeGreaterThan(0);
    expect(worker.lines.some((line) => line.includes(JOB_FINISHED))).toBe(true);
  }, TEST_TIMEOUT_MS);

  it("kill -9 during execution: the lease expires, another worker recovers it, effects happen once", async () => {
    const scenario = await seedScenario("kill-mid-run");
    const first = start("w1");
    await first.waitForLog(SANDBOX_ATTACHED, LOG_TIMEOUT_MS);
    signalWorker(first, "SIGKILL");
    const killedAt = Date.now();
    start("w2");
    await waitUntil(async () => (await snapshot(scenario)).retryCount === 1, RECOVERY_TIMEOUT_MS, "lease reaped and job requeued");
    mark(`requeued after ${Date.now() - killedAt} ms`);
    await untilTerminal(scenario, RECOVERY_TIMEOUT_MS);
    const after = await snapshot(scenario);
    saveEvidence("kill-mid-run", { ...after, killToTerminalMs: Date.now() - killedAt, leaseMs: LEASE_MS });
    expect(after).toMatchObject({ jobStatus: "SUCCEEDED", retryCount: 1, assistantReplies: 1, agentCommits: 1 });
    expect(after.creditsSpent).toBe(baseline.creditsSpent);
  }, TEST_TIMEOUT_MS);

  it("kill -9 after the turn commit but before the ack: the turn is not executed or billed twice", async () => {
    const scenario = await seedScenario("kill-after-commit");
    const first = start("w1");
    await first.waitForLog(TURN_COMMITTED, LOG_TIMEOUT_MS);
    signalWorker(first, "SIGKILL");
    const atKill = await snapshot(scenario);
    expect(TERMINAL.has(atKill.jobStatus), "precondition: the job must not be acknowledged yet").toBe(false);
    expect(atKill.agentCommits, "precondition: the turn commit must exist").toBe(1);
    start("w2");
    await untilTerminal(scenario, RECOVERY_TIMEOUT_MS);
    const after = await snapshot(scenario);
    saveEvidence("kill-after-commit", { atKill, after, baseline });
    expect(after.jobStatus).toBe("SUCCEEDED");
    expect(after.assistantReplies).toBe(1);
    expect(after.creditsSpent).toBe(baseline.creditsSpent);
    expect(after.agentCommits).toBe(1);
  }, TEST_TIMEOUT_MS);

  it("a stalled worker whose lease was taken over cannot apply its effects a second time", async () => {
    const scenario = await seedScenario("zombie");
    const stalled = start("w1");
    await stalled.waitForLog(SANDBOX_ATTACHED, LOG_TIMEOUT_MS);
    signalWorker(stalled, "SIGSTOP");
    const atStall = await snapshot(scenario);
    expect(TERMINAL.has(atStall.jobStatus), "precondition: the worker must stall before the job completes").toBe(false);
    start("w2");
    await untilTerminal(scenario, RECOVERY_TIMEOUT_MS);
    const takenOver = await snapshot(scenario);
    expect(takenOver.workerId, "precondition: the lease must have been taken over by w2").toBe("w2");
    signalWorker(stalled, "SIGCONT");
    await waitUntil(() => stalled.lines.some((line) => line.includes(JOB_FINISHED) || line.includes(LEASE_LOST)), RECOVERY_TIMEOUT_MS, "stalled worker to finish or be fenced out");
    const after = await snapshot(scenario);
    saveEvidence("zombie", { atStall, takenOver, after, baseline });
    expect(after.assistantReplies).toBe(1);
    expect(after.creditsSpent).toBe(baseline.creditsSpent);
    expect(after.workerId).toBe(takenOver.workerId);
  }, TEST_TIMEOUT_MS);

  it("an unrelated run keeps working while another worker dies", async () => {
    const doomed = await seedScenario("doomed");
    const first = start("w1");
    await first.waitForLog(SANDBOX_ATTACHED, LOG_TIMEOUT_MS);
    signalWorker(first, "SIGKILL");
    expect(TERMINAL.has(await jobStatus(doomed.jobId)), "precondition: the doomed job must be mid-run").toBe(false);
    const unrelated = await seedScenario("unrelated");
    start("w2");
    await untilTerminal(unrelated, RECOVERY_TIMEOUT_MS);
    const unrelatedAfter = await snapshot(unrelated);
    mark("unrelated finished");
    const doomedWhileUnrelatedFinished = (await snapshot(doomed)).jobStatus;
    saveEvidence("unrelated", { unrelatedAfter, doomedWhileUnrelatedFinished, baseline });
    expect(["PROVISIONING", "RUNNING"], "the doomed job is still held by the dead worker's lease").toContain(doomedWhileUnrelatedFinished);
    expect(unrelatedAfter).toMatchObject({ jobStatus: "SUCCEEDED", retryCount: 0, assistantReplies: 1 });
    expect(unrelatedAfter.creditsSpent).toBe(baseline.creditsSpent);
  }, TEST_TIMEOUT_MS);
});
