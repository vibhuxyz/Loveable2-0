import type { Provider } from "@repo/agent-core";

export interface PollerOptions {
  workerId?: string;
  pollIntervalMs?: number;
  leaseDurationMs?: number;
  maxConcurrency?: number;
  provider?: Provider;
}

export interface Poller {
  stop: () => void;
}
