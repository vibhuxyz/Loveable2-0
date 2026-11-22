import { OPEN_DECISION_LIMITS, OpenDecisionSchema, type OpenDecision } from "@repo/contracts";
import { z } from "zod";
import type { ParsedDecisions, SkippedDecision } from "./types";

const LIMITS = OPEN_DECISION_LIMITS;
const NO_DECISIONS: ParsedDecisions = { decisions: [], known: {}, skipped: [] };

const CandidateSchema = z.object({
  need: z.string().optional(),
  label: z.string().optional(),
  text: z.string().optional(),
  options: z.array(z.string()).optional(),
  defaultOptionIndex: z.number().optional(),
  impact: z.string().optional(),
});

const KnownEntrySchema = z.object({ need: z.string(), value: z.string() });

const PayloadSchema = z.object({
  decisions: z.array(z.unknown()).optional().catch(undefined),
  known: z.array(z.unknown()).optional().catch(undefined),
});

function flatten(text: string, maxChars: number): string {
  return text.replace(/\s+/g, " ").trim().slice(0, maxChars).trimEnd();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.maxNeedChars)
    .replace(/-+$/g, "");
}

function distinctOptions(raw: readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  const options: string[] = [];
  for (const item of raw ?? []) {
    const option = flatten(item, LIMITS.maxOptionChars);
    if (option.length === 0 || seen.has(option)) continue;
    seen.add(option);
    options.push(option);
    if (options.length === LIMITS.maxOptions) break;
  }
  return options;
}

function normalize(candidate: z.infer<typeof CandidateSchema>): unknown {
  const options = distinctOptions(candidate.options);
  const text = flatten(candidate.text ?? "", LIMITS.maxTextChars);
  const need = slugify(candidate.need ?? text);
  const defaultIndex = candidate.defaultOptionIndex ?? 0;
  const isUsableDefault = Number.isInteger(defaultIndex) && defaultIndex >= 0 && defaultIndex < options.length;
  return {
    need,
    label: flatten(candidate.label ?? need, LIMITS.maxLabelChars),
    text,
    options,
    defaultOptionIndex: isUsableDefault ? defaultIndex : 0,
    impact: candidate.impact === "high" ? "high" : "low",
  };
}

function parseOne(item: unknown): OpenDecision | string {
  const candidate = CandidateSchema.safeParse(item);
  if (!candidate.success) return "not an object";
  const decision = OpenDecisionSchema.safeParse(normalize(candidate.data));
  return decision.success ? decision.data : (decision.error.issues[0]?.message ?? "invalid decision");
}

function parseKnown(entries: readonly unknown[]): Record<string, string> {
  const known: Record<string, string> = {};
  for (const entry of entries) {
    const parsed = KnownEntrySchema.safeParse(entry);
    if (!parsed.success) continue;
    const need = slugify(parsed.data.need);
    const value = flatten(parsed.data.value, LIMITS.maxKnownValueChars);
    if (need.length === 0 || value.length === 0 || need in known) continue;
    known[need] = value;
    if (Object.keys(known).length === LIMITS.maxKnownFacts) break;
  }
  return known;
}

export function parseDecisions(json: unknown): ParsedDecisions {
  const payload = PayloadSchema.safeParse(json);
  if (!payload.success) return NO_DECISIONS;
  const decisions: OpenDecision[] = [];
  const skipped: SkippedDecision[] = [];
  const seen = new Set<string>();
  for (const [index, item] of (payload.data.decisions ?? []).entries()) {
    if (decisions.length === LIMITS.maxDecisions) {
      skipped.push({ index, reason: "over the decision cap" });
      continue;
    }
    const result = parseOne(item);
    if (typeof result === "string") skipped.push({ index, reason: result });
    else if (seen.has(result.need)) skipped.push({ index, reason: `duplicate need ${result.need}` });
    else {
      seen.add(result.need);
      decisions.push(result);
    }
  }
  return { decisions, known: parseKnown(payload.data.known ?? []), skipped };
}
