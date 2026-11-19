import { FINAL_RUN_STATUSES, TERMINAL_JOB_STATUSES } from "./constants";
import type { BuildSnapshot } from "./types";

export type BuildPhase = "running" | "finished" | "paused";

export function classifyBuild(snapshot: Pick<BuildSnapshot, "jobStatus" | "runStatus">): BuildPhase {
  if (!TERMINAL_JOB_STATUSES.includes(snapshot.jobStatus)) return "running";
  if (snapshot.runStatus !== undefined && FINAL_RUN_STATUSES.includes(snapshot.runStatus)) return "finished";
  return snapshot.jobStatus === "SUCCEEDED" ? "paused" : "finished";
}
