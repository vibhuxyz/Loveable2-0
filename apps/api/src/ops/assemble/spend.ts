import { CHARGE_PURPOSES, type ChargePurpose, type OpsPurposeSpend } from "@repo/contracts";
import type { LoadedPurposeSpend } from "../types";

const KNOWN_PURPOSES: ReadonlySet<string> = new Set(CHARGE_PURPOSES);

function knownPurposeOf(purpose: string | null): ChargePurpose | null {
  return purpose !== null && KNOWN_PURPOSES.has(purpose) ? (purpose as ChargePurpose) : null;
}

function addInto(totals: Map<ChargePurpose | null, OpsPurposeSpend>, row: LoadedPurposeSpend): void {
  const purpose = knownPurposeOf(row.purpose);
  const existing = totals.get(purpose);
  totals.set(purpose, {
    purpose,
    credits: (existing?.credits ?? 0) + row.credits,
    calls: (existing?.calls ?? 0) + row.calls,
  });
}

export function buildSpendByPurpose(rows: readonly LoadedPurposeSpend[]): OpsPurposeSpend[] {
  const totals = new Map<ChargePurpose | null, OpsPurposeSpend>();
  for (const row of rows) addInto(totals, row);
  const ordered: (ChargePurpose | null)[] = [...CHARGE_PURPOSES, null];
  return ordered.flatMap((purpose) => {
    const total = totals.get(purpose);
    return total === undefined || total.calls === 0 ? [] : [total];
  });
}
