import type { TurnVerdict } from "@repo/contracts";
import type { BrowserStatus, ReviewOutcome } from "../testing-agent";

export interface VerdictInput {
  readonly compilePassed: boolean;
  readonly compileReasons: readonly string[];
  readonly review: ReviewOutcome | undefined;
}

const COMPILE_FAILED = "Typecheck, build or lint failed.";
const REPAIR_BROKE_BUILD = "The repair did not pass typecheck and build.";

function fromBrowser(status: BrowserStatus): TurnVerdict {
  switch (status) {
    case "checked":
      return { kind: "verified" };
    case "disabled":
      return { kind: "unchecked" };
    case "no-pages":
      return { kind: "blocked", reason: "browser-check-skipped", detail: "the app has no pages to open" };
    case "browser-unavailable":
      return { kind: "blocked", reason: "browser-check-skipped", detail: "the browser could not be launched" };
    case "app-failed":
      return { kind: "blocked", reason: "app-did-not-start" };
    case "crashed":
      return { kind: "blocked", reason: "browser-check-crashed" };
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function fromReview(review: ReviewOutcome): TurnVerdict {
  if (review.isCancelled) return { kind: "blocked", reason: "cancelled" };
  switch (review.repair) {
    case "repair-failed":
      return { kind: "failed", reasons: [REPAIR_BROKE_BUILD, ...review.remaining] };
    case "still-failing":
    case "rolled-back":
      return { kind: "failed", reasons: review.remaining };
    case "recheck-unavailable":
      return { kind: "blocked", reason: "recheck-unavailable" };
    case "blocked":
      return { kind: "blocked", reason: review.blockedBy?.reason ?? "infrastructure", ...(review.blockedBy ? { detail: review.blockedBy.detail } : {}) };
    case "none":
    case "fixed":
      return review.remaining.length > 0 ? { kind: "failed", reasons: review.remaining } : fromBrowser(review.browser);
    default: {
      const unreachable: never = review.repair;
      return unreachable;
    }
  }
}

export function decideVerdict(input: VerdictInput): TurnVerdict {
  if (!input.compilePassed) return { kind: "failed", reasons: input.compileReasons.length > 0 ? input.compileReasons : [COMPILE_FAILED] };
  if (!input.review) return { kind: "blocked", reason: "browser-check-skipped", detail: "the testing review did not run" };
  return fromReview(input.review);
}
