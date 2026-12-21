import type { BusinessProfile, SectionPurpose } from "@repo/contracts";

const HOME_PURPOSES = new Map<string, readonly SectionPurpose[]>([
  ["Wedding invitation", ["hero", "story", "features"]],
  ["Birthday invitation", ["hero", "features", "cta"]],
  ["Travel journal", ["hero", "story", "gallery"]],
  ["Personal card", ["hero", "story", "cta"]],
  ["Creator card", ["hero", "gallery", "cta"]],
  ["Creator media kit", ["hero", "gallery", "story", "contact"]],
  ["Business card", ["hero", "contact"]],
  ["Restaurant", ["hero", "categories", "gallery", "location"]],
  ["Cafe", ["hero", "categories", "location"]],
  ["Hotel", ["hero", "gallery", "features", "location", "contact"]],
]);

export function presentationPurposes(profile: BusinessProfile | undefined) {
  return profile?.presentation ? HOME_PURPOSES.get(profile.industry) : undefined;
}
