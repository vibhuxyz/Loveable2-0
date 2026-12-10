import type { IntakeGate } from "../types";
import { INTERRUPTED_ERROR, KNOWN_STATUSES, WORKING_STATUSES } from "./constants";

export interface StoredIntake {
  gates: Readonly<Record<string, IntakeGate>>;
  activePrompts: Readonly<Record<string, string>>;
}

export function withEntry<T>(
  records: Readonly<Record<string, T>>,
  key: string,
  value: T | null,
  maxEntries: number,
): Record<string, T> {
  const others = Object.entries(records).filter(([existing]) => existing !== key);
  const entries = value === null ? others : [...others, [key, value] as const];
  return Object.fromEntries(entries.slice(-maxEntries));
}

export function interruptWorking(gate: IntakeGate): IntakeGate {
  return WORKING_STATUSES.has(gate.status) && gate.error === null ? { ...gate, error: INTERRUPTED_ERROR } : gate;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoredGate(value: unknown): value is IntakeGate {
  return (
    isRecord(value) &&
    typeof value.prompt === "string" &&
    typeof value.status === "string" &&
    KNOWN_STATUSES.has(value.status) &&
    Array.isArray(value.questions) &&
    Array.isArray(value.asked) &&
    isRecord(value.answers) &&
    typeof value.afterSeq === "number" &&
    (value.error === null || typeof value.error === "string")
  );
}

function restoreGates(value: unknown): Record<string, IntakeGate> {
  if (!isRecord(value)) return {};
  const gates: Record<string, IntakeGate> = {};
  for (const [sessionId, gate] of Object.entries(value)) {
    if (isStoredGate(gate)) gates[sessionId] = interruptWorking(gate);
  }
  return gates;
}

function restorePrompts(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export function restoreIntake(persisted: unknown): StoredIntake {
  if (!isRecord(persisted)) return { gates: {}, activePrompts: {} };
  return { gates: restoreGates(persisted.gates), activePrompts: restorePrompts(persisted.activePrompts) };
}
