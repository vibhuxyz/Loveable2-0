export interface LoadedJob {
  readonly id: string;
  readonly sessionId: string;
  readonly status: string;
  readonly error: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface LoadedSession {
  readonly id: string;
  readonly title: string | null;
  readonly status: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly projectName: string;
  readonly jobCount: number;
  readonly failedCount: number;
  readonly isStale: boolean;
}

export interface LoadedMessage {
  readonly id: string;
  readonly sessionId: string;
  readonly type: string;
  readonly role: string;
  readonly content: string;
  readonly createdAt: Date;
  readonly data: unknown;
}

export interface LoadedRunEvent {
  readonly id: string;
  readonly type: string;
  readonly data: unknown;
  readonly createdAt: Date;
  readonly sessionId: string;
}

export interface LoadedAggregates {
  readonly jobCount: number;
  readonly turnCount: number;
  readonly activeJobs: number;
  readonly credits: number;
  readonly costUsd: number;
  readonly tokenIn: number;
  readonly tokenOut: number;
}

export interface LoadedPurposeSpend {
  readonly purpose: string | null;
  readonly credits: number;
  readonly calls: number;
}

export interface LoadedOps {
  readonly jobs: readonly LoadedJob[];
  readonly sessions: readonly LoadedSession[];
  readonly messages: readonly LoadedMessage[];
  readonly runEvents: readonly LoadedRunEvent[];
  readonly aggregates: LoadedAggregates;
  readonly spendByPurpose: readonly LoadedPurposeSpend[];
}
