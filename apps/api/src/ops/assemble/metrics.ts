import type { OpsMetric } from "@repo/contracts";
import {
  FIRST_REPLY_TARGET_MS,
  JOB_P50_TARGET_MS,
  JOB_P95_TARGET_MS,
} from "../constants";
import { percentile } from "./percentile";

export function buildMetrics(input: {
  turnCount: number;
  jobCount: number;
  activeJobs: number;
  firstReplyMs: readonly number[];
  totalMs: readonly number[];
}): OpsMetric[] {
  const firstReplyP50 = percentile(input.firstReplyMs, 50);
  const jobP50 = percentile(input.totalMs, 50);
  const jobP95 = percentile(input.totalMs, 95);
  return [
    {
      key: "turns",
      label: "Turns / jobs",
      value: `${input.turnCount} / ${input.jobCount}`,
      hint: `${input.activeJobs} active now`,
      targetMs: null,
      sampleMs: null,
      tone: "neutral",
    },
    latencyMetric("first-reply", "First reply p50", firstReplyP50, FIRST_REPLY_TARGET_MS),
    latencyMetric("job-p50", "Job p50", jobP50, JOB_P50_TARGET_MS),
    latencyMetric("job-p95", "Job p95", jobP95, JOB_P95_TARGET_MS),
  ];
}

function latencyMetric(
  key: string,
  label: string,
  sampleMs: number | null,
  targetMs: number,
): OpsMetric {
  const tone = sampleMs == null ? "neutral" : sampleMs < targetMs ? "ok" : "warn";
  const value = sampleMs == null ? "—" : `${Math.round(sampleMs)} ms`;
  const hint = sampleMs == null ? "no samples yet" : tone === "ok" ? "within target" : "over target";
  return { key, label, value, hint, targetMs, sampleMs, tone };
}
