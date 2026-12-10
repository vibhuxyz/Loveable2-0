import type { VerificationResult } from "@repo/contracts";
import type { SerialQueue } from "./serial-queue";

export interface BuildBatcher {
  request(): Promise<VerificationResult>;
}

interface BatchState {
  waiting: Promise<VerificationResult> | undefined;
}

export function createBuildBatcher(queue: SerialQueue, build: () => Promise<VerificationResult>): BuildBatcher {
  const state: BatchState = { waiting: undefined };
  return {
    request(): Promise<VerificationResult> {
      if (state.waiting) return state.waiting;
      const next = queue.run(() => {
        state.waiting = undefined;
        return build();
      });
      state.waiting = next;
      return next;
    },
  };
}
