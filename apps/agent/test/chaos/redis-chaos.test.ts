import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import {
  assertChaosDatabase, cancelStaleJobs, jobStatus, mark, saveEvidence, seedScenario, snapshot, spawnWorker, waitUntil,
  type ChaosWorker, type Scenario,
} from "./harness";
import { startRedis, stopRedis } from "./redis-control";

const LEASE_MS = 12_000;
const LOG_TIMEOUT_MS = 60_000;
const RUN_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 180_000;
const OUTAGE_MS = 6_000;
const SANDBOX_ATTACHED = "job sandbox attached";
const TERMINAL: ReadonlySet<string> = new Set(["SUCCEEDED", "FAILED", "CANCELLED"]);

const live: ChaosWorker[] = [];
async function untilTerminal(scenario: Scenario): Promise<void> {
  await waitUntil(async () => TERMINAL.has(await jobStatus(scenario.jobId)), RUN_TIMEOUT_MS, `job ${scenario.jobId} terminal`);
}

describe.skipIf(!process.env.CHAOS)("redis chaos (real Redis container stopped and restarted)", () => {
  beforeAll(async () => {
    assertChaosDatabase();
    await startRedis();
    await cancelStaleJobs();
  });
  afterEach(async () => {
    for (const worker of live.splice(0)) worker.process.kill("SIGKILL");
    await startRedis();
    await cancelStaleJobs();
  });
  afterAll(() => startRedis());

  it("Redis down for the whole run: the job still completes from Postgres alone", async () => {
    await stopRedis();
    mark("redis stopped before the run");
    const scenario = await seedScenario("redis-down-whole-run");
    live.push(spawnWorker("w1", LEASE_MS));
    await untilTerminal(scenario);
    const after = await snapshot(scenario);
    saveEvidence("redis-down-whole-run", after);
    expect(after).toMatchObject({ jobStatus: "SUCCEEDED", retryCount: 0, assistantReplies: 1, agentCommits: 1 });
  }, TEST_TIMEOUT_MS);

  it("Redis killed mid-run and restarted: no lost, duplicated or double-billed work", async () => {
    const control = await seedScenario("redis-restart-control");
    const controlWorker = spawnWorker("w-control", LEASE_MS);
    live.push(controlWorker);
    await untilTerminal(control);
    const baseline = await snapshot(control);
    controlWorker.process.kill("SIGKILL");

    const scenario = await seedScenario("redis-restart-mid-run");
    const worker = spawnWorker("w1", LEASE_MS);
    live.push(worker);
    await worker.waitForLog(SANDBOX_ATTACHED, LOG_TIMEOUT_MS);
    await stopRedis();
    mark("redis stopped mid-run");
    await Bun.sleep(OUTAGE_MS);
    await startRedis();
    mark("redis restarted");
    await untilTerminal(scenario);
    const after = await snapshot(scenario);
    saveEvidence("redis-restart-mid-run", { after, baseline, redisErrors: worker.lines.filter((line) => /redis|ECONNREFUSED/i.test(line)).length });
    expect(after).toMatchObject({ jobStatus: "SUCCEEDED", retryCount: 0, assistantReplies: 1, agentCommits: 1 });
    expect(after.creditsSpent).toBe(baseline.creditsSpent);
  }, TEST_TIMEOUT_MS);

  it("after the restart, a fresh worker connects to Redis again and completes a new job", async () => {
    await stopRedis();
    await Bun.sleep(OUTAGE_MS / 2);
    await startRedis();
    const scenario = await seedScenario("redis-after-restart");
    const worker = spawnWorker("w1", LEASE_MS);
    live.push(worker);
    await untilTerminal(scenario);
    const after = await snapshot(scenario);
    saveEvidence("redis-after-restart", after);
    expect(after).toMatchObject({ jobStatus: "SUCCEEDED", retryCount: 0, assistantReplies: 1 });
  }, TEST_TIMEOUT_MS);
});
