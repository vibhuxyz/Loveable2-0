export type SkipReason =
  | "invalid-entry"
  | "too-many-entries"
  | "no-request"
  | "not-production"
  | "not-get"
  | "error-status"
  | "asset-or-api"
  | "bot"
  | "duplicate-request";

export interface PageViewCount {
  readonly vercelProjectId: string;
  readonly day: string;
  readonly pageViews: number;
}

export interface CountResult {
  readonly counts: readonly PageViewCount[];
  readonly skipped: Readonly<Partial<Record<SkipReason, number>>>;
}
