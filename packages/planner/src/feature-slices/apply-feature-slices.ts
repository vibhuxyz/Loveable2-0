import type { Blueprint } from "@repo/contracts";
import { assignSlices } from "./assign-slices";
import { checkDraft, withGate } from "./gate-slices";
import { hoistSlices } from "./hoist-slices";
import type { SliceDraft, SliceKeys, SlicedDrafts } from "./types";

export function applyFeatureSlices<T extends SliceDraft>(blueprint: Blueprint, drafts: readonly T[], keys: SliceKeys): SlicedDrafts<T | SliceDraft> {
  const assignment = assignSlices(blueprint, drafts, keys);
  const index = hoistSlices(drafts, assignment.indexByKey);
  const usedSlices = assignment.slices.filter((_slice, position) => drafts.some((draft) => index.get(draft.key) === position));
  const groups = assignment.slices.map((_slice, position) => drafts.filter((draft) => index.get(draft.key) === position));
  const nonEmpty = groups.filter((group) => group.length > 0);
  const output = nonEmpty.flatMap((group, position) => {
    const slice = usedSlices[position];
    if (!slice) return [];
    const gated = group.map((draft) => ({ ...withGate(draft, usedSlices[position - 1]), featureId: slice.id }));
    const isLast = position === nonEmpty.length - 1;
    return isLast ? gated : [...gated, checkDraft(slice, group, nonEmpty.slice(position + 1).flat())];
  });
  return { drafts: output, slices: usedSlices };
}
