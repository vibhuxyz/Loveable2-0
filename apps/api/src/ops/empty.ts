import type { LoadedOps } from "./types";

export function emptyLoadedOps(): LoadedOps {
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
  };
}

export function isUnreachableDb(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = "code" in error ? String(error.code) : "";
  return (
    code === "P1001" ||
    code === "ECONNREFUSED" ||
    error.message.includes("ECONNREFUSED") ||
    error.message.includes("Can't reach database")
  );
}
