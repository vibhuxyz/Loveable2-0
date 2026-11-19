export interface FailedTask {
  readonly title: string;
  readonly attempts: number;
  readonly lastError: string;
}

export interface BuildSnapshot {
  readonly jobStatus: string;
  readonly jobError: string | undefined;
  readonly runStatus: string | undefined;
  readonly stopReason: string | undefined;
  readonly taskCounts: Readonly<Record<string, number>>;
  readonly failedTasks: readonly FailedTask[];
  readonly costUsd: number;
  readonly attemptCount: number;
}

export type BuildOutcome =
  | { readonly kind: "finished"; readonly snapshot: BuildSnapshot }
  | { readonly kind: "paused"; readonly snapshot: BuildSnapshot }
  | { readonly kind: "timed-out"; readonly snapshot: BuildSnapshot }
  | { readonly kind: "cost-capped"; readonly snapshot: BuildSnapshot };
