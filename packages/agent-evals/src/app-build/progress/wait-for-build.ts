import type { ApiClient } from "../api";
import { z } from "zod";
import { classifyBuild } from "./classify-build";
import { BUILD_DEADLINE_MS, DEFAULT_COST_CAP_USD, PAUSE_SETTLE_MS, POLL_INTERVAL_MS } from "./constants";
import { clearPendingImageGates } from "./clear-gates";
import { readBuildSnapshot, type SnapshotTarget } from "./snapshot";
import type { BuildOutcome } from "./types";

export interface WaitForBuildInput extends SnapshotTarget {
  readonly client: ApiClient;
  readonly onProgress?: (line: string) => void;
  readonly deadlineMs?: number;
  readonly costCapUsd?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function describe(counts: Readonly<Record<string, number>>): string {
  return Object.entries(counts).sort(([left], [right]) => left.localeCompare(right)).map(([status, count]) => `${status}=${count}`).join(" ");
}

async function settlePausedBuild(target: SnapshotTarget): Promise<BuildOutcome> {
  await sleep(PAUSE_SETTLE_MS);
  const settled = await readBuildSnapshot(target);
  return classifyBuild(settled) === "finished" ? { kind: "finished", snapshot: settled } : { kind: "paused", snapshot: settled };
}

export async function waitForBuild(input: WaitForBuildInput): Promise<BuildOutcome> {
  const deadline = Date.now() + (input.deadlineMs ?? BUILD_DEADLINE_MS);
  for (;;) {
    const snapshot = await readBuildSnapshot(input);
    input.onProgress?.(`job=${snapshot.jobStatus} run=${snapshot.runStatus ?? "-"} tasks: ${describe(snapshot.taskCounts)} cost=$${snapshot.costUsd.toFixed(3)}`);
    const phase = classifyBuild(snapshot);
    if (phase === "finished") return { kind: "finished", snapshot };
    if (phase === "paused") return settlePausedBuild(input);
    if (snapshot.costUsd > (input.costCapUsd ?? DEFAULT_COST_CAP_USD)) {
      await input.client.request({ method: "POST", path: `/conversation/${input.sessionId}/stop`, schema: z.unknown(), body: {} });
      return { kind: "cost-capped", snapshot };
    }
    if (Date.now() >= deadline) return { kind: "timed-out", snapshot };
    const cleared = await clearPendingImageGates(input.client, input.sessionId);
    if (cleared > 0) input.onProgress?.(`filled ${cleared} pending image request(s) with stock or placeholder images`);
    await sleep(POLL_INTERVAL_MS);
  }
}
