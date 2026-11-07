export interface AgentJobResult {
  jobId: string;
  sessionId: string;
  stopReason: string;
}

export const STALE_LEASE_STOP_REASON = "staleLease";
