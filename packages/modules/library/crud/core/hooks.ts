import type { AuthUser } from "@/modules/auth/core";

export interface RecordEvent {
  readonly resource: string;
  readonly id: string;
  readonly user: AuthUser;
}

export interface CrudHooks {
  onRecordCreated(event: RecordEvent): Promise<void> | void;
  onRecordUpdated(event: RecordEvent): Promise<void> | void;
  onRecordDeleted(event: RecordEvent): Promise<void> | void;
}
