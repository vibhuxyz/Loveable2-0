export interface StatusTask {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly owns: readonly string[];
  readonly featureId?: string;
}
