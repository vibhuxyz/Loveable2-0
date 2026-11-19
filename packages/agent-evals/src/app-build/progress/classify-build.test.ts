import { describe, expect, it } from "bun:test";
import { classifyBuild } from "./classify-build";
import { describeBuildOutcome } from "./describe-outcome";
import { latestStopReason, stopReasonOf } from "./stop-reason";

describe("classifyBuild", () => {
  it("keeps waiting while the job is still running, even if the run looks done", () => {
    expect(classifyBuild({ jobStatus: "RUNNING", runStatus: "COMPLETED" })).toBe("running");
    expect(classifyBuild({ jobStatus: "MISSING", runStatus: undefined })).toBe("running");
  });

  it("finishes when the job ended and the run reached a final status", () => {
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: "COMPLETED" })).toBe("finished");
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: "FAILED" })).toBe("finished");
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: "CANCELLED" })).toBe("finished");
  });

  it("reports paused when the job succeeded but the run never finished", () => {
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: "RUNNING" })).toBe("paused");
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: "PAUSED" })).toBe("paused");
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: "QUEUED" })).toBe("paused");
    expect(classifyBuild({ jobStatus: "SUCCEEDED", runStatus: undefined })).toBe("paused");
  });

  it("finishes a failed or cancelled job instead of calling it paused", () => {
    expect(classifyBuild({ jobStatus: "FAILED", runStatus: "RUNNING" })).toBe("finished");
    expect(classifyBuild({ jobStatus: "CANCELLED", runStatus: "RUNNING" })).toBe("finished");
  });
});

describe("stop reason", () => {
  it("reads the reason from a stop message", () => {
    expect(stopReasonOf({ stopReason: "overBudget" })).toBe("overBudget");
  });

  it("ignores data without a usable reason", () => {
    expect(stopReasonOf(null)).toBeUndefined();
    expect(stopReasonOf({ stopReason: "" })).toBeUndefined();
    expect(stopReasonOf({ verification: [] })).toBeUndefined();
  });

  it("takes the newest message that carries a reason", () => {
    const newestFirst = [{ data: null }, { data: { stopReason: "loopDeadline" } }, { data: { stopReason: "completed" } }];
    expect(latestStopReason(newestFirst)).toBe("loopDeadline");
    expect(latestStopReason([])).toBeUndefined();
  });
});

describe("describeBuildOutcome", () => {
  const snapshot = { jobStatus: "SUCCEEDED", jobError: undefined, runStatus: "RUNNING", stopReason: "loopDeadline", taskCounts: { PENDING: 17, DONE: 3 }, failedTasks: [], costUsd: 0.4, attemptCount: 5 };

  it("names the stop reason and the unfinished work of a paused build", () => {
    expect(describeBuildOutcome({ kind: "paused", snapshot })).toBe("paused job=SUCCEEDED run=RUNNING stopReason=loopDeadline pendingTasks=17");
  });
});
