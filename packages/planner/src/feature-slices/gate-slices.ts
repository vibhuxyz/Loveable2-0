import { canonicalizeDeclaration, resourcesOverlap } from "../ownership";
import { FEATURE_CHECK_KEY_PREFIX, FEATURE_RESOURCE_PREFIX } from "./constants";
import { featureLabel } from "./feature-label";
import type { FeatureSlice, SliceDraft } from "./types";

function isOwnedLater(resource: string, laterOwns: readonly string[]): boolean {
  const canonical = canonicalizeDeclaration(resource);
  return laterOwns.some((owned) => resourcesOverlap(canonical, canonicalizeDeclaration(owned)));
}

function checkReads(sliceDrafts: readonly SliceDraft[], laterDrafts: readonly SliceDraft[]): string[] {
  const laterOwns = laterDrafts.flatMap((draft) => draft.owns);
  const owned = [...new Set(sliceDrafts.flatMap((draft) => draft.owns))].sort();
  return owned.filter((resource) => !isOwnedLater(resource, laterOwns));
}

export function featureResource(featureId: string): string {
  return `${FEATURE_RESOURCE_PREFIX}${featureId}`;
}

export function checkDraft(slice: FeatureSlice, sliceDrafts: readonly SliceDraft[], laterDrafts: readonly SliceDraft[]): SliceDraft {
  return {
    key: `${FEATURE_CHECK_KEY_PREFIX}${slice.id}`,
    type: "feature-check",
    title: `Check feature: ${featureLabel(slice.id, slice.entityName)}`,
    owns: [featureResource(slice.id)],
    reads: checkReads(sliceDrafts, laterDrafts),
    featureId: slice.id,
  };
}

export function withGate<T extends SliceDraft>(draft: T, previous: FeatureSlice | undefined): T {
  if (!previous) return draft;
  return { ...draft, reads: [...draft.reads, featureResource(previous.id)] };
}
