export interface SupervisorConfig {
  port: number;
  sandboxRoot: string;
  leaseDurationMs?: number;
  packageAllowlist?: readonly string[];
  upstreamRegistryUrl?: string;
}

export interface SupervisorInstance {
  port: number;
  baseUrl: string;
  sweptTemps: readonly string[];
  stop: () => Promise<void>;
}
