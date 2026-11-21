export interface MeteredUsage {
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens: number;
  readonly costCredits: number;
}

export interface UsageMeter {
  charge(usage: MeteredUsage): Promise<void>;
}
