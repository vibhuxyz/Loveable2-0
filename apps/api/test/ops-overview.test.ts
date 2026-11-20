import { describe, expect, it } from "bun:test";
import { assembleOverview, percentile } from "../src/ops";
import type { LoadedJob, LoadedOps } from "../src/ops/types";

const NOW = new Date("2026-11-08T12:00:00.000Z");

function job(overrides: Partial<LoadedJob> & Pick<LoadedJob, "id" | "sessionId">): LoadedJob {
  return {
    status: "SUCCEEDED",
    error: null,
    createdAt: new Date("2026-11-08T11:59:00.000Z"),
    updatedAt: new Date("2026-11-08T11:59:10.000Z"),
    ...overrides,
  };
}

function emptyOps(overrides: Partial<LoadedOps> = {}): LoadedOps {
  return {
    jobs: [],
    sessions: [],
    messages: [],
    runEvents: [],
    spendByPurpose: [],
    aggregates: {
      jobCount: 0,
      turnCount: 0,
      activeJobs: 0,
      credits: 0,
      costUsd: 0,
      tokenIn: 0,
      tokenOut: 0,
    },
    ...overrides,
  };
}

describe("percentile", () => {
  it("returns null for an empty list", () => {
    expect(percentile([], 50)).toBeNull();
  });

  it("returns the nearest-rank value", () => {
    expect(percentile([10, 20, 30, 40], 50)).toBe(20);
    expect(percentile([10, 20, 30, 40], 95)).toBe(40);
  });
});

describe("assembleOverview", () => {
  it("builds session, turn, bar and error rows from loaded jobs", () => {
    const overview = assembleOverview(
      emptyOps({
        jobs: [
          job({ id: "job-ok", sessionId: "sess-aaaaaa", status: "SUCCEEDED" }),
          job({
            id: "job-bad",
            sessionId: "sess-bbbbbb",
            status: "FAILED",
            error: "sandbox timeout",
            createdAt: new Date("2026-11-08T11:58:00.000Z"),
            updatedAt: new Date("2026-11-08T11:58:05.000Z"),
          }),
        ],
        sessions: [
          {
            id: "sess-aaaaaa",
            title: "Build site",
            status: "IDLE",
            createdAt: new Date("2026-11-08T11:50:00.000Z"),
            updatedAt: NOW,
            projectName: "Demo",
            jobCount: 1,
            failedCount: 0,
            isStale: false,
          },
        ],
        messages: [
          {
            id: "msg-1",
            sessionId: "sess-aaaaaa",
            type: "text",
            role: "assistant",
            content: "Done",
            createdAt: new Date("2026-11-08T11:59:02.000Z"),
            data: null,
          },
        ],
        aggregates: {
          jobCount: 2,
          turnCount: 2,
          activeJobs: 0,
          credits: 270000,
          costUsd: 1.2,
          tokenIn: 100,
          tokenOut: 40,
        },
      }),
      [{ name: "api", status: "ok", detail: "up", latencyMs: 0 }],
      NOW,
    );

    expect(overview.activeJobs).toBe(0);
    expect(overview.sessions).toHaveLength(1);
    expect(overview.turns).toHaveLength(2);
    expect(overview.errors.total).toBe(1);
    expect(overview.errors.groups[0]?.key).toBe("sandbox timeout");
    expect(overview.bars.some((bar) => bar.firstReplyMs === 2000)).toBe(true);
    expect(overview.events.some((event) => event.event === "job_failed")).toBe(true);
    expect(overview.metrics[0]?.value).toBe("2 / 2");
  });
});
