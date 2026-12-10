export interface MessageRow {
  readonly type: string;
  readonly content: string;
  readonly data: unknown;
}

export interface MessageCounts {
  readonly repairAttempts: number;
  readonly browserRepairAttempts: number;
  readonly rollbacks: number;
  readonly toolCalls: number;
  readonly diagnosticToolCalls: Readonly<Record<string, number>>;
}

export interface RunMetrics extends MessageCounts {
  readonly tokenIn: number;
  readonly tokenOut: number;
  readonly costCredits: string;
  readonly durationMs: number;
  readonly finalVerdict: string | null;
  readonly isMessageScanTruncated: boolean;
}
