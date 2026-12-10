import type { AutoMergeResult } from "../auto-merge-session";
import type { ReviewOutcome } from "../testing-agent";

function mergedMessage(review: ReviewOutcome | undefined): string {
  if (review && !review.passed) {
    return "⚠️ Typecheck and lint passed and the work was merged to main, but the testing agent still found problems (listed above).";
  }
  if (review?.browserChecked) return "✅ Typecheck, lint and the browser check passed. Merged to main.";
  return "✅ Typecheck and lint passed and merged to main. The app was not checked in a browser.";
}

export function mergeMessage(merge: AutoMergeResult, review: ReviewOutcome | undefined): string {
  if (merge.merged) return mergedMessage(review);
  if (merge.conflict) return `⚠️ Verification passed, but the merge to main hit a conflict: ${merge.message}. Resolve it in the Diff tab.`;
  return `⚠️ Verification passed, but merging to main failed: ${merge.message}. Try Merge in the Diff tab.`;
}
