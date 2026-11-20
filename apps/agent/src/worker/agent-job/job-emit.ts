import type { AgentEventSink } from "@repo/agent-core";
import { StaleLeaseError } from "@repo/db";
import { createEmitAdapter, type EmitAdapterOptions } from "../emit-adapter";
import type { JobLease } from "./job-lease";

export function createJobEmit(options: EmitAdapterOptions, lease: JobLease): AgentEventSink {
  const adapter = createEmitAdapter(options);
  return async (event) => {
    try {
      await adapter.emit(event);
    } catch (error) {
      if (!(error instanceof StaleLeaseError)) throw error;
      lease.lose();
    }
  };
}
