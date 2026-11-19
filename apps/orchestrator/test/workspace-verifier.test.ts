import { describe, expect, it } from "bun:test";
import type { ExecutableTask } from "../src/executor";
import { createWorkspaceVerifier } from "../src/executor/verifier/workspace-verifier";

const TASK: ExecutableTask = { id: "task-1", status: "running", dependsOn: [], owns: [], title: "Task", attemptsMade: 0 };
const SIGNAL = new AbortController().signal;

function deferred() {
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

describe("createWorkspaceVerifier", () => {
  it("never runs two verifications of one workspace at the same time", async () => {
    const gates = [deferred(), deferred()];
    const events: string[] = [];
    let index = 0;
    const verifier = createWorkspaceVerifier("/work", async () => {
      const mine = index;
      index += 1;
      events.push(`start-${mine}`);
      await gates[mine]?.promise;
      events.push(`end-${mine}`);
      return [];
    });
    const first = verifier(TASK, SIGNAL);
    const second = verifier(TASK, SIGNAL);
    await Promise.resolve();
    expect(events).toEqual(["start-0"]);
    gates[0]?.release();
    await first;
    await Promise.resolve();
    gates[1]?.release();
    await second;
    expect(events).toEqual(["start-0", "end-0", "start-1", "end-1"]);
  });

  it("keeps running queued verifications after one throws", async () => {
    let calls = 0;
    const verifier = createWorkspaceVerifier("/work", async () => {
      calls += 1;
      if (calls === 1) throw new Error("install crashed");
      return [{ ok: true, check: "tsc", errors: [] }];
    });
    const failing = verifier(TASK, SIGNAL).catch((error: unknown) => (error instanceof Error ? error.message : "unknown"));
    const next = verifier(TASK, SIGNAL);
    expect(await failing).toBe("install crashed");
    expect(await next).toEqual([{ ok: true, check: "tsc", errors: [] }]);
  });
});
