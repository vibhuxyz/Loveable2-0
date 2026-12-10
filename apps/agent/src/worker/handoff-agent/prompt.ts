import type { StoredVerdictKind, VerificationResult } from "@repo/contracts";
import { MAX_CHANGED_FILES, MAX_OPEN_ITEM_CHARS, MAX_OPEN_ITEMS, SAVE_HANDOFF_TOOL } from "./constants";

const CONTEXT_TAG = "handoff-context";

export interface HandoffPromptInput {
  readonly memory: string;
  readonly verifyResults: readonly VerificationResult[];
  readonly verdict: StoredVerdictKind;
  readonly openItems: readonly string[];
  readonly testingNotes: string;
  readonly commit: string;
  readonly changedPaths: readonly string[];
}

const VERDICT_LINE: Readonly<Record<StoredVerdictKind, string>> = {
  verified: "Typecheck, build, lint and the browser check passed for this turn.",
  unchecked: "Typecheck, build and lint passed. The app was NOT opened in a browser, so nothing is browser-verified.",
  failed: "Verification failed. Nothing from this turn is verified.",
  blocked: "Verification could not finish. Nothing from this turn is verified.",
  legacy: "The verification result is unknown. Nothing from this turn is verified.",
};

function verificationLines(results: readonly VerificationResult[]): string[] {
  return results.map((result) => `${result.check} ${result.ok ? "passed" : "failed"}`);
}

function flatten(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > MAX_OPEN_ITEM_CHARS ? `${flat.slice(0, MAX_OPEN_ITEM_CHARS - 1)}…` : flat;
}

function section(title: string, lines: readonly string[]): string[] {
  return lines.length === 0 ? [] : ["", title, ...lines];
}

function contextBody(input: HandoffPromptInput): string {
  const files = [...input.changedPaths].sort().slice(0, MAX_CHANGED_FILES).map((path) => `- ${path}`);
  const open = input.openItems.slice(0, MAX_OPEN_ITEMS).map((item) => `- ${flatten(item)}`);
  return [
    `Last commit: ${input.commit}`,
    "",
    `Verification (measured by the platform): ${VERDICT_LINE[input.verdict]}`,
    ...verificationLines(input.verifyResults),
    ...section("Problems still open (measured):", open),
    ...section("Testing notes (a model's opinion, not measured):", input.testingNotes ? [flatten(input.testingNotes)] : []),
    ...section("Files changed in this turn:", files),
    ...section("Project memory (what the user asked for; not proof that anything was built):", input.memory ? [input.memory] : []),
  ].join("\n");
}

export function handoffPrompt(input: HandoffPromptInput): string {
  return [
    "You are the handoff agent. You do not change the app and you cannot read its files.",
    `Call ${SAVE_HANDOFF_TOOL} once with markdown notes for the user, then stop. Use exactly these sections:`,
    "## Built and verified — only items backed by the changed files above AND a verified result.",
    "## Built, not verified — items backed by the changed files whose verification did not pass or did not run.",
    "## Requested, not built — requests from the project memory with no matching changed files.",
    "## Open problems — the measured problems above, word for word.",
    "## How to continue",
    "Never call a requested feature built unless a changed file shows it. Do not add new product requirements.",
    "",
    `<${CONTEXT_TAG}>`,
    contextBody(input).replaceAll(`</${CONTEXT_TAG}>`, `<\\/${CONTEXT_TAG}>`),
    `</${CONTEXT_TAG}>`,
    "",
    'After saving, return only JSON: {"title":"short title","bullets":["what was built and verified"],"note":"optional open item"}',
  ].join("\n");
}
