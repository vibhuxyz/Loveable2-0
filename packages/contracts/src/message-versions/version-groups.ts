import { isUserPromptRow, type TurnRow } from "../revert-marker";

export interface VersionGroup {
  readonly rootSeq: number;
  readonly versionSeqs: readonly number[];
}

export interface SeqRange {
  readonly fromSeq: number;
  readonly toSeq: number;
}

export function versionRootOf(row: Pick<TurnRow, "seq" | "data">): number {
  const data = row.data;
  if (typeof data === "object" && data !== null && "versionOf" in data) {
    const root = (data as { versionOf: unknown }).versionOf;
    if (typeof root === "number" && Number.isInteger(root)) return root;
  }
  return row.seq;
}

export function buildVersionGroups(rows: readonly TurnRow[]): readonly VersionGroup[] {
  const seqsByRoot = new Map<number, number[]>();
  for (const row of rows) {
    if (!isUserPromptRow(row)) continue;
    const rootSeq = versionRootOf(row);
    seqsByRoot.set(rootSeq, [...(seqsByRoot.get(rootSeq) ?? []), row.seq]);
  }
  return [...seqsByRoot.entries()]
    .map(([rootSeq, seqs]) => ({ rootSeq, versionSeqs: [...seqs].sort((a, b) => a - b) }))
    .sort((a, b) => a.rootSeq - b.rootSeq);
}

export function latestPromptGroup(rows: readonly TurnRow[]): VersionGroup | undefined {
  return buildVersionGroups(rows).at(-1);
}

export function supersededRanges(rows: readonly TurnRow[], selectedByRoot: ReadonlyMap<number, number>): readonly SeqRange[] {
  const lastSeq = rows.at(-1)?.seq ?? 0;
  return buildVersionGroups(rows).flatMap((group) => {
    const selectedSeq = selectedByRoot.get(group.rootSeq) ?? group.versionSeqs.at(-1);
    return group.versionSeqs.flatMap((seq, index) =>
      seq === selectedSeq ? [] : [{ fromSeq: seq, toSeq: (group.versionSeqs[index + 1] ?? lastSeq + 1) - 1 }],
    );
  });
}

export function isSeqInRanges(seq: number, ranges: readonly SeqRange[]): boolean {
  return ranges.some((range) => seq >= range.fromSeq && seq <= range.toSeq);
}

export function withoutSupersededRows<Row extends TurnRow>(rows: readonly Row[]): Row[] {
  const ranges = supersededRanges(rows, new Map());
  return rows.filter((row) => !isSeqInRanges(row.seq, ranges));
}
