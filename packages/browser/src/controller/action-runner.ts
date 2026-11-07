import type { Page } from "playwright-core";
import { ActionLog } from "./action-log";
import type { NetworkGuard } from "./network-guard";
import type { PageEvents } from "./page-events";
import { redactUrl } from "./redact";
import { classifyFailure, withDeadline } from "./run-action";
import type { ActionRecord, ActionReport, FailureCode, Outcome } from "./types";

const SUMMARY_CHARS = 120;

export interface RunnerDeps {
  readonly page: Page;
  readonly events: PageEvents;
  readonly guard: NetworkGuard;
  readonly maxActions: number;
  readonly observeDeadlineMs: number;
  readonly onActivity?: (label: string) => void;
}

function summarize(value: unknown, fallback: string): string {
  if (typeof value === "string") return value.slice(0, SUMMARY_CHARS);
  if (typeof value === "object" && value !== null && "message" in value && typeof value.message === "string") {
    return value.message.slice(0, SUMMARY_CHARS);
  }
  return fallback;
}

export class ActionRunner {
  private readonly log = new ActionLog();
  private actionCount = 0;
  private isClosed = false;

  constructor(private readonly deps: RunnerDeps) {}

  entries(): readonly ActionRecord[] {
    return this.log.entries();
  }

  markClosed(): void {
    this.isClosed = true;
  }

  async act(action: string, target: string, deadlineMs: number, work: (shots: string[]) => Promise<string>): Promise<Outcome<ActionReport>> {
    const { page, events, guard } = this.deps;
    const errorsBefore = events.errorCount();
    const blockedBefore = guard.blockedRequests().length;
    return this.run(action, target, deadlineMs, async (shots) => {
      const message = await work(shots);
      return {
        message,
        url: redactUrl(page.url()),
        title: await page.title(),
        newErrors: events.errorCount() - errorsBefore,
        blocked: guard.blockedRequests().slice(blockedBefore),
        screenshots: shots,
      };
    });
  }

  observe<T>(action: string, target: string, work: () => Promise<T>): Promise<Outcome<T>> {
    return this.run(action, target, this.deps.observeDeadlineMs, work);
  }

  private async run<T>(action: string, target: string, deadlineMs: number, work: (shots: string[]) => Promise<T>): Promise<Outcome<T>> {
    const shots: string[] = [];
    const startedAt = Date.now();
    const record = (status: "ok" | "failed", message: string, code?: FailureCode): void => {
      this.deps.onActivity?.(`${action} ${target}`.trim());
      const url = this.isClosed ? "about:blank" : this.deps.page.url();
      this.log.push({ action, target, status, message, ...(code ? { code } : {}), durationMs: Date.now() - startedAt, url: redactUrl(url), screenshots: shots });
    };
    const refusal = this.refuse();
    if (refusal) {
      record("failed", refusal.message, refusal.code);
      return { ok: false, ...refusal };
    }
    this.actionCount += 1;
    try {
      const value = await withDeadline(work(shots), deadlineMs, action);
      record("ok", summarize(value, action));
      return { ok: true, value };
    } catch (error) {
      const failure = classifyFailure(error);
      record("failed", failure.message, failure.code);
      return { ok: false, ...failure };
    }
  }

  private refuse(): { code: "closed" | "budget-exhausted"; message: string } | undefined {
    if (this.isClosed) return { code: "closed", message: "The browser session is closed" };
    if (this.actionCount >= this.deps.maxActions) {
      return { code: "budget-exhausted", message: `Action limit of ${this.deps.maxActions} reached for this session` };
    }
    return undefined;
  }
}
