import { cancelFlagKey, get as cacheGet } from "@repo/cache";
import { StaleLeaseError } from "@repo/db";
import { CANCEL_POLL_MS, HEARTBEAT_MS } from "./constants";

export class JobLease {
  readonly controller = new AbortController();
  private isLeaseLost = false;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private cancelPoll: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly sessionId: string) {}

  get isLost(): boolean {
    return this.isLeaseLost;
  }

  lose(): void {
    this.isLeaseLost = true;
    this.controller.abort();
  }

  start(renewLease: () => Promise<void>): void {
    this.heartbeat = setInterval(() => {
      renewLease().catch((error: unknown) => {
        if (error instanceof StaleLeaseError) this.lose();
      });
    }, HEARTBEAT_MS);
    this.cancelPoll = setInterval(() => {
      cacheGet<boolean>(cancelFlagKey(this.sessionId))
        .then((cancelled) => {
          if (cancelled) this.controller.abort();
        })
        .catch(() => {});
    }, CANCEL_POLL_MS);
  }

  stop(): void {
    clearInterval(this.heartbeat);
    clearInterval(this.cancelPoll);
  }
}
