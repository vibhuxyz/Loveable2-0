import type { TaskType } from "@repo/contracts";

export type FeatureKind = "foundation" | "auth" | "entity" | "account" | "pages" | "finish";

export interface SliceDraft {
  readonly key: string;
  readonly type: TaskType;
  readonly title: string;
  readonly owns: readonly string[];
  readonly reads: readonly string[];
  readonly featureId?: string;
}

export interface FeatureSlice {
  readonly id: string;
  readonly kind: FeatureKind;
  readonly entityName?: string;
}

export interface SliceKeys {
  readonly page: (route: string) => string;
  readonly api: (entityName: string) => string;
}

export interface SlicedDrafts<T extends SliceDraft> {
  readonly drafts: T[];
  readonly slices: readonly FeatureSlice[];
}
