import type { Task } from "@repo/contracts";

export type TaskSpec = Pick<
  Task,
  | "id"
  | "type"
  | "title"
  | "owns"
  | "reads"
  | "riskTier"
  | "capability"
  | "verification"
  | "featureId"
>;

export interface DroppedPage {
  readonly title: string;
  readonly files: readonly string[];
  readonly reason: string;
}

export type TaskDraft = Pick<TaskSpec, "type" | "title" | "owns" | "reads" | "featureId"> & {
  key: string;
};
