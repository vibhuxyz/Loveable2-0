import { MAX_LOG_ENTRIES } from "./constants";
import type { ActionRecord } from "./types";

export type NewActionRecord = Omit<ActionRecord, "seq">;

export class ActionLog {
  private records: ActionRecord[] = [];
  private nextSeq = 1;

  push(record: NewActionRecord): ActionRecord {
    const entry: ActionRecord = { ...record, seq: this.nextSeq };
    this.nextSeq += 1;
    this.records = [...this.records, entry].slice(-MAX_LOG_ENTRIES);
    return entry;
  }

  entries(): readonly ActionRecord[] {
    return this.records;
  }

  get total(): number {
    return this.nextSeq - 1;
  }
}
