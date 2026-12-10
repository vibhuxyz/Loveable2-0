import type { BlockReason, TurnVerdict } from "@repo/contracts";

const MAX_LISTED_REASONS = 5;
const MAX_REASON_CHARS = 200;

const BLOCK_TEXT: Readonly<Record<BlockReason, string>> = {
  "app-did-not-start": "the built app did not start, so it could not be checked in a browser",
  "browser-check-skipped": "the app was not checked in a browser",
  "browser-check-crashed": "the browser check crashed",
  "recheck-unavailable": "the repair could not be rechecked in a browser",
  "workspace-out-of-sync": "the files the agent edited and the files that were verified are out of sync",
  "changed-during-verify": "files changed while verification was running",
  "changed-after-verify": "files changed after verification",
  "main-advanced-reverify-failed": "main changed since this work started, and the combined result did not pass verification",
  "route-root-shadowed": "a root app/ or pages/ folder would hide the src/app routes",
  "fence-restore-failed": "an out-of-scope change could not be undone",
  provisioning: "a required service or setting is not connected",
  provider: "the model provider was unavailable",
  infrastructure: "the build environment failed",
  cancelled: "the run was stopped before verification finished",
};

function clip(text: string): string {
  return text.length > MAX_REASON_CHARS ? `${text.slice(0, MAX_REASON_CHARS - 1)}…` : text;
}

function listReasons(reasons: readonly string[]): string {
  const shown = reasons.slice(0, MAX_LISTED_REASONS).map(clip);
  const more = reasons.length - shown.length;
  return `${shown.join("; ")}${more > 0 ? ` (+${more} more)` : ""}`;
}

export function notMergedReason(verdict: TurnVerdict): string {
  switch (verdict.kind) {
    case "verified":
    case "unchecked":
      return "";
    case "failed":
      return `problems remain: ${listReasons(verdict.reasons)}`;
    case "blocked":
      return verdict.detail ? `${BLOCK_TEXT[verdict.reason]} (${clip(verdict.detail)})` : BLOCK_TEXT[verdict.reason];
    default: {
      const unreachable: never = verdict;
      return unreachable;
    }
  }
}

export function notMergedMessage(verdict: TurnVerdict): string {
  return `⛔ Not merged to main: ${notMergedReason(verdict)}. Your changes are saved on this session's checkpoint.`;
}

export function mergedMessage(verdict: TurnVerdict): string {
  if (verdict.kind === "verified") return "✅ Typecheck, build, lint and the browser check passed. Merged to main.";
  return "⚠️ Typecheck, build and lint passed and the work was merged to main. The browser check is turned off, so the app was not opened in a browser. Publishing this version needs your explicit confirmation.";
}
